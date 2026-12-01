from __future__ import annotations

import json
import re
from datetime import datetime
from typing import Optional

import numpy as np
import pandas as pd
from google import genai
from google.genai import types
from sqlalchemy import text
from sqlalchemy.orm import Session

try:
    from backend.database import GEMINI_API_KEY, GEMINI_MODEL
    from backend.services.time_utils import (
        DAY_TYPES,
        SLOT_ORDER_MAP,
        TIME_SLOTS,
        get_time_context,
        get_wib_now,
    )
except ImportError:
    from database import GEMINI_API_KEY, GEMINI_MODEL
    from services.time_utils import (
        DAY_TYPES,
        SLOT_ORDER_MAP,
        TIME_SLOTS,
        get_time_context,
        get_wib_now,
    )

TOP_K = 3


def get_recommendations(
    db: Session,
    time_slot: Optional[str] = None,
    day_type: Optional[str] = None,
) -> dict:
    """Fetch Top-3 recommendations for the current or simulated WIB context."""
    ctx = get_time_context()
    is_simulated = time_slot is not None or day_type is not None

    target_slot = time_slot.strip() if time_slot is not None else ctx["time_slot"]
    target_day = day_type.strip() if day_type is not None else ctx["day_type"]

    if target_slot not in TIME_SLOTS:
        raise ValueError(
            f"time_slot tidak valid: '{target_slot}'. Pilihan: {', '.join(TIME_SLOTS)}"
        )
    if target_day not in DAY_TYPES:
        raise ValueError(
            f"day_type tidak valid: '{target_day}'. Pilihan: {', '.join(DAY_TYPES)}"
        )

    rows = db.execute(
        text("""
            SELECT
                fr.rec_id,
                fr.time_slot,
                fr.day_type,
                fr.rank_order,
                fr.product_id,
                fr.product_name,
                fr.category,
                p.price,
                p.short_desc,
                p.image_url,
                fr.decay_score,
                fr.promo_tagline,
                fr.updated_at
            FROM schema_datamart.final_recommendations fr
            JOIN schema_oltp.products p ON p.product_id = fr.product_id
            WHERE fr.time_slot = :time_slot
              AND fr.day_type = :day_type
              AND COALESCE(p.is_active, TRUE) = TRUE
            ORDER BY fr.rank_order ASC
            LIMIT :top_k
        """),
        {"time_slot": target_slot, "day_type": target_day, "top_k": TOP_K},
    ).mappings().all()

    recommendations = [
        {
            "rec_id": int(r["rec_id"]),
            "time_slot": r["time_slot"],
            "day_type": r["day_type"],
            "rank_order": int(r["rank_order"]),
            "product_id": int(r["product_id"]),
            "product_name": r["product_name"],
            "category": r["category"],
            "price": int(r["price"]),
            "short_desc": r["short_desc"],
            "image_url": r["image_url"],
            "decay_score": float(r["decay_score"]),
            "promo_tagline": r["promo_tagline"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]

    return {
        "time_slot": target_slot,
        "day_type": target_day,
        "current_hour_wib": ctx["current_hour_wib"],
        "current_time_wib": ctx["current_time_wib"],
        "is_simulated": is_simulated,
        "recommendations": recommendations,
    }


def _score_time_decay_model(df_sub: pd.DataFrame, num_products: int) -> pd.DataFrame:
    """Compute Time-Decay Weighted Demand Scorer across all (time_slot, day_type) contexts."""
    work = df_sub.copy()
    work["weighted_share"] = work["qty_share_in_slot"] * work["recency_weight_linear"]
    max_qty = float(work["total_qty"].max()) if len(work) > 0 else 0.0
    work["norm_momentum"] = np.clip(work["qty_momentum"], 0, None) / (max_qty + 1e-6)
    work["weighted_momentum"] = work["norm_momentum"] * work["recency_weight_linear"]

    agg = (
        work.groupby(
            ["time_slot", "slot_order", "day_type", "product_id", "product_name", "category"],
            as_index=False,
        )
        .agg(
            w_share=("weighted_share", "sum"),
            w_sum=("recency_weight_linear", "sum"),
            w_mom=("weighted_momentum", "mean"),
        )
    )
    agg["base_decay"] = np.where(agg["w_sum"] > 0, agg["w_share"] / agg["w_sum"], 0.0)
    agg["raw_score"] = 0.85 * agg["base_decay"] + 0.15 * agg["w_mom"]
    ctx_sum = agg.groupby(["time_slot", "day_type"])["raw_score"].transform("sum")
    default_share = 1.0 / max(num_products, 1)
    agg["pred_share"] = np.where(ctx_sum > 0, agg["raw_score"] / ctx_sum, default_share)
    agg["model_score"] = agg["pred_share"].round(4)
    return agg


def _fallback_tagline(row: pd.Series) -> str:
    return (
        f"Pilihan favorit {str(row['time_slot']).lower()} di "
        f"{str(row['day_type']).lower()}, {str(row['short_desc']).lower()}"
    )


def _clean_tagline(raw_text: str, fallback: str) -> str:
    if not raw_text:
        return fallback
    text_clean = re.sub(r'["“”\'`*#]', "", str(raw_text)).strip()
    text_clean = re.sub(r"\s+", " ", text_clean)
    words = text_clean.split()
    if len(words) < 3 or len(words) > 25:
        return fallback
    return text_clean if text_clean.endswith((".", "!")) else text_clean + "."


def _generate_batch_taglines(top3_df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, int]]:
    """Call Gemini API once in batch JSON mode with single attempt and safe fallback."""
    result_df = top3_df.copy()
    result_df["promo_tagline"] = result_df.apply(_fallback_tagline, axis=1)
    result_df["sumber_copy"] = "Fallback"

    if not GEMINI_API_KEY:
        counts = {str(k): int(v) for k, v in result_df["sumber_copy"].value_counts().items()}
        return result_df, counts

    items_payload = [
        {
            "idx": int(idx),
            "time_slot": r["time_slot"],
            "day_type": r["day_type"],
            "rank": int(r["rank_order"]),
            "product_name": r["product_name"],
            "category": r["category"],
            "desc": r["short_desc"],
        }
        for idx, r in result_df.iterrows()
    ]

    batch_prompt = (
        "Kamu adalah copywriter kedai roti dan kopi artisan 'Kala Seduh'. "
        "Buatkan 1 kalimat promosi singkat berbahasa Indonesia (maksimal 14 kata, nada hangat dan elegan, "
        "tanpa tanda kutip, tanpa emoji, tanpa hashtag) untuk setiap item dalam JSON berikut. "
        'Kembalikan HANYA JSON array berisi objek dengan format [{"idx": 0, "tagline": "..."}, ...].\n\n'
        f"Data menu:\n{json.dumps(items_payload, ensure_ascii=False)}"
    )

    try:
        client = genai.Client(
            api_key=GEMINI_API_KEY,
            http_options=types.HttpOptions(
                timeout=20000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=batch_prompt,
            config=types.GenerateContentConfig(
                temperature=0.7,
                response_mime_type="application/json",
            ),
        )
        raw_resp = (response.text or "").strip()
        if raw_resp.startswith("```"):
            raw_resp = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_resp, flags=re.DOTALL).strip()

        parsed = json.loads(raw_resp)
        tagline_map = {int(item["idx"]): item["tagline"] for item in parsed if "idx" in item and "tagline" in item}

        for idx, r in result_df.iterrows():
            if idx in tagline_map:
                fb = _fallback_tagline(r)
                cleaned = _clean_tagline(tagline_map[idx], fb)
                result_df.at[idx, "promo_tagline"] = cleaned
                if cleaned != fb:
                    result_df.at[idx, "sumber_copy"] = f"Gemini API ({GEMINI_MODEL})"
    except Exception:
        # Fallback safely when API quota/model/network fails
        pass

    counts = {str(k): int(v) for k, v in result_df["sumber_copy"].value_counts().items()}
    return result_df, counts


def run_refresh_pipeline(db: Session) -> dict:
    """Re-run OLTP->Staging->DWH->Datamart ETL, DS feature engineering, Time-Decay scorer, and GenAI copywriting."""
    # 1. Sync dim_products & Extract OLTP -> Staging
    db.execute(text("""
        INSERT INTO schema_dwh.dim_products (product_id, product_name, category, sku_code, unit_price)
        SELECT product_id, product_name, category, sku_code, price
        FROM schema_oltp.products
        ON CONFLICT (product_id) DO UPDATE
        SET product_name = EXCLUDED.product_name,
            category = EXCLUDED.category,
            sku_code = EXCLUDED.sku_code,
            unit_price = EXCLUDED.unit_price;
    """))

    db.execute(text("TRUNCATE TABLE schema_staging.stg_orders, schema_staging.stg_order_items;"))
    db.execute(text("""
        INSERT INTO schema_staging.stg_orders
        (order_id, order_code, customer_name, table_note, payment_method, total_amount, status, created_at, paid_at)
        SELECT order_id, order_code, customer_name, table_note, payment_method, total_amount, status, created_at, paid_at
        FROM schema_oltp.orders;
    """))
    db.execute(text("""
        INSERT INTO schema_staging.stg_order_items
        (item_id, order_id, product_id, quantity, subtotal)
        SELECT item_id, order_id, product_id, quantity, subtotal
        FROM schema_oltp.order_items;
    """))

    # 2. Transform & Load -> DWH (only PAID orders)
    db.execute(text("TRUNCATE TABLE schema_dwh.fact_sales RESTART IDENTITY;"))
    db.execute(text("""
        INSERT INTO schema_dwh.dim_date (date_key, full_date, day_of_week, day_type, month_key)
        SELECT DISTINCT
            TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')::INTEGER,
            (created_at AT TIME ZONE 'Asia/Jakarta')::DATE,
            EXTRACT(ISODOW FROM (created_at AT TIME ZONE 'Asia/Jakarta'))::SMALLINT,
            CASE WHEN EXTRACT(ISODOW FROM (created_at AT TIME ZONE 'Asia/Jakarta')) >= 6 THEN 'Weekend' ELSE 'Weekday' END,
            TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')
        FROM schema_staging.stg_orders
        WHERE status = 'PAID'
        ON CONFLICT (date_key) DO NOTHING;
    """))
    db.execute(text("""
        INSERT INTO schema_dwh.fact_sales
        (order_id, item_id, product_key, date_key, hour_num, quantity, subtotal)
        SELECT
            o.order_id,
            oi.item_id,
            dp.product_key,
            TO_CHAR(o.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')::INTEGER,
            EXTRACT(HOUR FROM (o.created_at AT TIME ZONE 'Asia/Jakarta'))::SMALLINT,
            oi.quantity,
            oi.subtotal
        FROM schema_staging.stg_orders o
        JOIN schema_staging.stg_order_items oi ON oi.order_id = o.order_id
        JOIN schema_dwh.dim_products dp ON dp.product_id = oi.product_id
        WHERE o.status = 'PAID';
    """))

    # 3. Aggregate -> schema_datamart.dm_hourly_product_sales
    db.execute(text("TRUNCATE TABLE schema_datamart.dm_hourly_product_sales RESTART IDENTITY;"))
    db.execute(text("""
        INSERT INTO schema_datamart.dm_hourly_product_sales
        (month_key, time_slot, day_type, product_id, product_name, category, total_qty, total_revenue, order_count)
        SELECT
            dd.month_key,
            dt.time_slot,
            dd.day_type,
            dp.product_id,
            dp.product_name,
            dp.category,
            SUM(fs.quantity),
            SUM(fs.subtotal),
            COUNT(DISTINCT fs.order_id)
        FROM schema_dwh.fact_sales fs
        JOIN schema_dwh.dim_products dp ON dp.product_key = fs.product_key
        JOIN schema_dwh.dim_date dd ON dd.date_key = fs.date_key
        JOIN schema_dwh.dim_time dt ON dt.hour_num = fs.hour_num
        GROUP BY dd.month_key, dt.time_slot, dd.day_type, dp.product_id, dp.product_name, dp.category;
    """))

    etl_fact_rows = int(db.execute(text("SELECT COUNT(*) FROM schema_dwh.fact_sales")).scalar() or 0)
    dm_rows = db.execute(
        text("SELECT * FROM schema_datamart.dm_hourly_product_sales ORDER BY month_key, time_slot, day_type, product_id")
    ).mappings().all()
    product_rows = db.execute(
        text("""
            SELECT product_id, product_name, category, price, short_desc
            FROM schema_oltp.products
            WHERE COALESCE(is_active, TRUE) = TRUE
            ORDER BY product_id
        """)
    ).mappings().all()

    dm_raw = pd.DataFrame([dict(r) for r in dm_rows])
    products_df = pd.DataFrame([dict(r) for r in product_rows])

    if dm_raw.empty:
        dm_raw = pd.DataFrame(
            columns=["month_key", "time_slot", "day_type", "product_id", "total_qty", "total_revenue", "order_count"]
        )
        months = [get_wib_now().strftime("%Y-%m")]
    else:
        months = sorted(dm_raw["month_key"].unique().tolist())

    # 4. Feature Engineering -> schema_datamart.ds_model_features
    slots = list(TIME_SLOTS)
    day_types = list(DAY_TYPES)

    full_grid = pd.MultiIndex.from_product(
        [months, slots, day_types, products_df["product_id"].tolist()],
        names=["month_key", "time_slot", "day_type", "product_id"],
    ).to_frame(index=False)

    clean_df = full_grid.merge(
        products_df[["product_id", "product_name", "category", "price"]],
        on="product_id",
        how="left",
    )
    clean_df = clean_df.merge(
        dm_raw[["month_key", "time_slot", "day_type", "product_id", "total_qty", "total_revenue", "order_count"]],
        on=["month_key", "time_slot", "day_type", "product_id"],
        how="left",
    )

    for col in ["total_qty", "total_revenue", "order_count"]:
        clean_df[col] = clean_df[col].fillna(0).astype(int)

    clean_df["slot_order"] = clean_df["time_slot"].map(SLOT_ORDER_MAP).astype(int)

    feat_df = clean_df.sort_values(["product_id", "time_slot", "day_type", "month_key"]).copy()
    month_to_idx = {m: i for i, m in enumerate(months)}
    max_idx = max(month_to_idx.values()) if month_to_idx else 0

    feat_df["month_recency_idx"] = feat_df["month_key"].map(month_to_idx).astype(int)
    feat_df["recency_weight_linear"] = np.where(
        max_idx > 0,
        0.30 + 0.70 * (feat_df["month_recency_idx"] / max_idx),
        1.00,
    ).round(4)
    feat_df["recency_weight_exp"] = np.exp(
        -0.5 * (max_idx - feat_df["month_recency_idx"])
    ).round(4)
    feat_df["is_weekend"] = (feat_df["day_type"] == "Weekend").astype(int)

    ctx_qty = feat_df.groupby(["month_key", "time_slot", "day_type"])["total_qty"].transform("sum")
    ctx_rev = feat_df.groupby(["month_key", "time_slot", "day_type"])["total_revenue"].transform("sum")

    feat_df["qty_share_in_slot"] = np.where(ctx_qty > 0, feat_df["total_qty"] / ctx_qty, 0.0).round(4)
    feat_df["rev_share_in_slot"] = np.where(ctx_rev > 0, feat_df["total_revenue"] / ctx_rev, 0.0).round(4)
    feat_df["avg_qty_per_order"] = np.where(
        feat_df["order_count"] > 0,
        feat_df["total_qty"] / feat_df["order_count"],
        0.0,
    ).round(4)

    feat_df["lag_1m_qty"] = (
        feat_df.groupby(["product_id", "time_slot", "day_type"])["total_qty"]
        .shift(1)
        .fillna(0)
        .astype(int)
    )
    feat_df["qty_momentum"] = (feat_df["total_qty"] - feat_df["lag_1m_qty"]).astype(int)

    cols_to_save = [
        "month_key", "month_recency_idx", "recency_weight_linear", "recency_weight_exp",
        "time_slot", "slot_order", "day_type", "is_weekend",
        "product_id", "product_name", "category", "price",
        "total_qty", "total_revenue", "order_count",
        "qty_share_in_slot", "rev_share_in_slot", "avg_qty_per_order",
        "lag_1m_qty", "qty_momentum",
    ]
    feat_df = (
        feat_df[cols_to_save]
        .sort_values(["month_key", "slot_order", "day_type", "product_id"])
        .reset_index(drop=True)
    )

    db.execute(text("""
        CREATE TABLE IF NOT EXISTS schema_datamart.ds_model_features (
            feature_id              SERIAL PRIMARY KEY,
            month_key               CHAR(7) NOT NULL,
            month_recency_idx       SMALLINT NOT NULL,
            recency_weight_linear   NUMERIC(8, 4) NOT NULL,
            recency_weight_exp      NUMERIC(8, 4) NOT NULL,
            time_slot               VARCHAR(20) NOT NULL,
            slot_order              SMALLINT NOT NULL,
            day_type                VARCHAR(15) NOT NULL,
            is_weekend              SMALLINT NOT NULL,
            product_id              INTEGER NOT NULL,
            product_name            VARCHAR(120) NOT NULL,
            category                VARCHAR(50) NOT NULL,
            price                   INTEGER NOT NULL,
            total_qty               INTEGER NOT NULL,
            total_revenue           INTEGER NOT NULL,
            order_count             INTEGER NOT NULL,
            qty_share_in_slot       NUMERIC(8, 4) NOT NULL,
            rev_share_in_slot       NUMERIC(8, 4) NOT NULL,
            avg_qty_per_order       NUMERIC(8, 4) NOT NULL,
            lag_1m_qty              INTEGER NOT NULL,
            qty_momentum            INTEGER NOT NULL,
            UNIQUE (month_key, time_slot, day_type, product_id)
        );
    """))
    db.execute(text("TRUNCATE TABLE schema_datamart.ds_model_features RESTART IDENTITY;"))
    db.execute(
        text("""
            INSERT INTO schema_datamart.ds_model_features (
                month_key, month_recency_idx, recency_weight_linear, recency_weight_exp,
                time_slot, slot_order, day_type, is_weekend,
                product_id, product_name, category, price,
                total_qty, total_revenue, order_count,
                qty_share_in_slot, rev_share_in_slot, avg_qty_per_order,
                lag_1m_qty, qty_momentum
            )
            SELECT
                month_key, month_recency_idx, recency_weight_linear, recency_weight_exp,
                time_slot, slot_order, day_type, is_weekend,
                product_id, product_name, category, price,
                total_qty, total_revenue, order_count,
                qty_share_in_slot, rev_share_in_slot, avg_qty_per_order,
                lag_1m_qty, qty_momentum
            FROM jsonb_to_recordset(CAST(:payload AS jsonb)) AS t(
                month_key CHAR(7),
                month_recency_idx SMALLINT,
                recency_weight_linear NUMERIC(8, 4),
                recency_weight_exp NUMERIC(8, 4),
                time_slot VARCHAR(20),
                slot_order SMALLINT,
                day_type VARCHAR(15),
                is_weekend SMALLINT,
                product_id INTEGER,
                product_name VARCHAR(120),
                category VARCHAR(50),
                price INTEGER,
                total_qty INTEGER,
                total_revenue INTEGER,
                order_count INTEGER,
                qty_share_in_slot NUMERIC(8, 4),
                rev_share_in_slot NUMERIC(8, 4),
                avg_qty_per_order NUMERIC(8, 4),
                lag_1m_qty INTEGER,
                qty_momentum INTEGER
            )
        """),
        {"payload": json.dumps(feat_df.to_dict(orient="records"), ensure_ascii=False)},
    )

    # 5. Time-Decay Weighted Demand Scorer -> Top-3 per context (30 rows)
    full_scored = _score_time_decay_model(feat_df, num_products=len(products_df))
    full_scored = full_scored.sort_values(
        ["slot_order", "day_type", "model_score", "product_id"],
        ascending=[True, True, False, True],
    )
    top3_df = full_scored.groupby(["time_slot", "day_type"], as_index=False).head(TOP_K).copy()
    top3_df["rank_order"] = top3_df.groupby(["time_slot", "day_type"]).cumcount() + 1
    top3_df = top3_df.merge(products_df[["product_id", "price", "short_desc"]], on="product_id", how="left")
    top3_df = top3_df.sort_values(["slot_order", "day_type", "rank_order"]).reset_index(drop=True)

    # 6. Gemini Batch Copywriting with fallback
    top3_with_copy, copy_source_summary = _generate_batch_taglines(top3_df)

    records_to_insert = [
        {
            "time_slot": r["time_slot"],
            "day_type": r["day_type"],
            "rank_order": int(r["rank_order"]),
            "product_id": int(r["product_id"]),
            "product_name": r["product_name"],
            "category": r["category"],
            "decay_score": float(r["model_score"]),
            "promo_tagline": r["promo_tagline"],
        }
        for _, r in top3_with_copy.iterrows()
    ]

    db.execute(text("TRUNCATE TABLE schema_datamart.final_recommendations RESTART IDENTITY;"))
    db.execute(
        text("""
            INSERT INTO schema_datamart.final_recommendations
            (time_slot, day_type, rank_order, product_id, product_name, category, decay_score, promo_tagline, updated_at)
            SELECT time_slot, day_type, rank_order, product_id, product_name, category, decay_score, promo_tagline, NOW()
            FROM jsonb_to_recordset(CAST(:payload AS jsonb)) AS t(
                time_slot VARCHAR(20),
                day_type VARCHAR(15),
                rank_order SMALLINT,
                product_id INTEGER,
                product_name VARCHAR(120),
                category VARCHAR(50),
                decay_score NUMERIC(10, 4),
                promo_tagline TEXT
            )
        """),
        {"payload": json.dumps(records_to_insert, ensure_ascii=False)},
    )
    db.commit()

    updated_at = db.execute(
        text("SELECT MAX(updated_at) FROM schema_datamart.final_recommendations")
    ).scalar() or datetime.now()

    return {
        "status": "ok",
        "message": "Pipeline ETL, feature engineering, Time-Decay scorer, dan rekomendasi berhasil diperbarui.",
        "etl_fact_rows": etl_fact_rows,
        "dm_hourly_rows": int(len(dm_rows)),
        "ds_feature_rows": int(len(feat_df)),
        "recommendations_count": int(len(records_to_insert)),
        "copy_source_summary": copy_source_summary,
        "updated_at": updated_at,
    }
