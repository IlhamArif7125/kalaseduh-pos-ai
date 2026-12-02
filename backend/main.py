from __future__ import annotations

import hmac
import os
from collections import defaultdict
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

try:
    from backend.database import ADMIN_PIN, CASHIER_PIN, get_db
    from backend.schemas import (
        AnalyticsKPI,
        AnalyticsResponse,
        CreateOrderRequest,
        CreateProductRequest,
        DeleteProductResponse,
        FinalRecommendationRowOut,
        HealthResponse,
        OrderItemOut,
        OrderOut,
        ProductOut,
        ProductSalesSummaryOut,
        RecommendationsResponse,
        RefreshPipelineResponse,
        TimeSlotAggregationOut,
        UpdateProductRequest,
        VerifyPinRequest,
        VerifyPinResponse,
    )
    from backend.services.recommender import get_recommendations, run_refresh_pipeline
    from backend.services.time_utils import SLOT_ORDER_MAP, get_wib_now
except ImportError:
    from database import ADMIN_PIN, CASHIER_PIN, get_db
    from schemas import (
        AnalyticsKPI,
        AnalyticsResponse,
        CreateOrderRequest,
        CreateProductRequest,
        DeleteProductResponse,
        FinalRecommendationRowOut,
        HealthResponse,
        OrderItemOut,
        OrderOut,
        ProductOut,
        ProductSalesSummaryOut,
        RecommendationsResponse,
        RefreshPipelineResponse,
        TimeSlotAggregationOut,
        UpdateProductRequest,
        VerifyPinRequest,
        VerifyPinResponse,
    )
    from services.recommender import get_recommendations, run_refresh_pipeline
    from services.time_utils import SLOT_ORDER_MAP, get_wib_now

app = FastAPI(
    title="Kala Seduh API",
    description="Backend FastAPI untuk sistem pemesanan & rekomendasi kontekstual Kala Seduh",
    version="1.0.0",
)

def _build_cors_origins() -> list[str]:
    defaults = ["http://localhost:5173", "http://127.0.0.1:5173"]
    raw_frontend_url = os.getenv("FRONTEND_URL", "")
    extra = [
        origin.strip().rstrip("/")
        for origin in raw_frontend_url.split(",")
        if origin.strip()
    ]
    return list(dict.fromkeys([*defaults, *extra]))


app.add_middleware(
    CORSMiddleware,
    allow_origins=_build_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _match_pin_role(pin: Optional[str]) -> Optional[str]:
    if not pin:
        return None
    if ADMIN_PIN and hmac.compare_digest(pin, ADMIN_PIN):
        return "admin"
    if CASHIER_PIN and hmac.compare_digest(pin, CASHIER_PIN):
        return "cashier"
    return None


def require_staff_pin(
    x_staff_pin: Optional[str] = Header(default=None, alias="X-Staff-Pin"),
) -> str:
    role = _match_pin_role(x_staff_pin)
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Header X-Staff-Pin tidak valid atau tidak ditemukan.",
        )
    return role


def require_admin_pin(role: str = Depends(require_staff_pin)) -> str:
    if role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Endpoint ini hanya dapat diakses oleh Admin.",
        )
    return role


def _fetch_order_items_map(db: Session, order_ids: list[int]) -> dict[int, list[OrderItemOut]]:
    if not order_ids:
        return {}
    rows = db.execute(
        text("""
            SELECT
                oi.order_id,
                oi.product_id,
                p.product_name,
                oi.quantity AS qty,
                p.price AS unit_price,
                oi.subtotal
            FROM schema_oltp.order_items oi
            JOIN schema_oltp.products p ON p.product_id = oi.product_id
            WHERE oi.order_id = ANY(:order_ids)
            ORDER BY oi.item_id ASC
        """),
        {"order_ids": order_ids},
    ).mappings().all()

    items_map: dict[int, list[OrderItemOut]] = defaultdict(list)
    for r in rows:
        items_map[int(r["order_id"])].append(
            OrderItemOut(
                product_id=int(r["product_id"]),
                product_name=r["product_name"],
                qty=int(r["qty"]),
                unit_price=int(r["unit_price"]),
                subtotal=int(r["subtotal"]),
            )
        )
    return items_map


def _build_order_out(order_row: dict, items: list[OrderItemOut]) -> OrderOut:
    raw_paid = order_row.get("amount_paid")
    raw_change = order_row.get("change_amount")
    return OrderOut(
        order_id=int(order_row["order_id"]),
        order_code=order_row["order_code"],
        customer_name=order_row["customer_name"],
        table_number=order_row["table_note"] or "Takeaway",
        payment_method=order_row["payment_method"],
        total_amount=int(order_row["total_amount"]),
        amount_paid=int(raw_paid) if raw_paid is not None else None,
        change_amount=int(raw_change) if raw_change is not None else None,
        status=order_row["status"],
        created_at=order_row["created_at"],
        paid_at=order_row["paid_at"],
        items=items,
    )


def _generate_next_order_code(db: Session) -> str:
    date_part = get_wib_now().strftime("%y%m%d")
    prefix = f"KS-{date_part}-"
    existing_codes = db.execute(
        text("SELECT order_code FROM schema_oltp.orders WHERE order_code LIKE :pattern"),
        {"pattern": f"{prefix}%"},
    ).scalars().all()

    max_seq = 0
    for code in existing_codes:
        suffix = code[len(prefix):]
        if suffix.isdigit():
            max_seq = max(max_seq, int(suffix))
    return f"{prefix}{max_seq + 1:04d}"


@app.get("/api/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    try:
        db.execute(text("SELECT 1"))
        return HealthResponse(
            status="ok",
            database="connected",
            detail="Koneksi ke Supabase PostgreSQL berhasil.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Koneksi database gagal: {exc}",
        )


@app.post("/api/auth/verify-pin", response_model=VerifyPinResponse)
def verify_pin(payload: VerifyPinRequest) -> VerifyPinResponse:
    role = _match_pin_role(payload.pin.strip())
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="PIN tidak valid.",
        )
    return VerifyPinResponse(valid=True, role=role)  # type: ignore[arg-type]


def _build_product_out(row: dict) -> ProductOut:
    return ProductOut(
        product_id=int(row["product_id"]),
        product_name=row["product_name"],
        category=row["category"],
        price=int(row["price"]),
        short_desc=row["short_desc"],
        image_url=row.get("image_url"),
        is_active=bool(row.get("is_active", True)),
    )


@app.get("/api/products", response_model=list[ProductOut])
def list_products(db: Session = Depends(get_db)) -> list[ProductOut]:
    rows = db.execute(
        text("""
            SELECT product_id, product_name, category, price, short_desc, image_url, COALESCE(is_active, TRUE) AS is_active
            FROM schema_oltp.products
            WHERE COALESCE(is_active, TRUE) = TRUE
            ORDER BY product_id ASC
        """)
    ).mappings().all()
    return [_build_product_out(dict(r)) for r in rows]


@app.get("/api/admin/products", response_model=list[ProductOut])
def list_admin_products(
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> list[ProductOut]:
    rows = db.execute(
        text("""
            SELECT product_id, product_name, category, price, short_desc, image_url, COALESCE(is_active, TRUE) AS is_active
            FROM schema_oltp.products
            ORDER BY COALESCE(is_active, TRUE) DESC, product_id ASC
        """)
    ).mappings().all()
    return [_build_product_out(dict(r)) for r in rows]


@app.post("/api/admin/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_admin_product(
    payload: CreateProductRequest,
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> ProductOut:
    try:
        db.execute(
            text("""
                SELECT setval(
                    pg_get_serial_sequence('schema_oltp.products', 'product_id'),
                    COALESCE((SELECT MAX(product_id) FROM schema_oltp.products), 1)
                )
            """)
        )

        existing_skus = set(
            db.execute(text("SELECT sku_code FROM schema_oltp.products")).scalars().all()
        )
        next_num = (
            int(db.execute(text("SELECT COALESCE(MAX(product_id), 0) + 1 FROM schema_oltp.products")).scalar() or 1)
        )
        sku_code = f"KS-{next_num:02d}"
        while sku_code in existing_skus:
            next_num += 1
            sku_code = f"KS-{next_num:02d}"

        created_row = db.execute(
            text("""
                INSERT INTO schema_oltp.products
                (product_name, category, price, stock, sku_code, short_desc, image_url, is_active)
                VALUES (:product_name, :category, :price, 50, :sku_code, :short_desc, :image_url, TRUE)
                RETURNING product_id, product_name, category, price, short_desc, image_url, is_active
            """),
            {
                "product_name": payload.product_name,
                "category": payload.category,
                "price": payload.price,
                "sku_code": sku_code,
                "short_desc": payload.short_desc,
                "image_url": payload.image_url,
            },
        ).mappings().first()
        assert created_row is not None

        db.execute(
            text("""
                INSERT INTO schema_dwh.dim_products (product_id, product_name, category, sku_code, unit_price)
                VALUES (:product_id, :product_name, :category, :sku_code, :unit_price)
                ON CONFLICT (product_id) DO UPDATE
                SET product_name = EXCLUDED.product_name,
                    category = EXCLUDED.category,
                    sku_code = EXCLUDED.sku_code,
                    unit_price = EXCLUDED.unit_price
            """),
            {
                "product_id": int(created_row["product_id"]),
                "product_name": created_row["product_name"],
                "category": created_row["category"],
                "sku_code": sku_code,
                "unit_price": int(created_row["price"]),
            },
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Data menu duplikat atau melanggar batasan database: {exc.orig}",
        )
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Gagal menyimpan menu ke database: {exc}",
        )

    return _build_product_out(dict(created_row))


@app.patch("/api/admin/products/{product_id}", response_model=ProductOut)
def update_admin_product(
    product_id: int,
    payload: UpdateProductRequest,
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> ProductOut:
    existing = db.execute(
        text("""
            SELECT product_id, product_name, category, price, short_desc, image_url, COALESCE(is_active, TRUE) AS is_active, sku_code
            FROM schema_oltp.products
            WHERE product_id = :product_id
        """),
        {"product_id": product_id},
    ).mappings().first()
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Menu dengan ID {product_id} tidak ditemukan.",
        )

    fields_set = payload.model_fields_set
    next_name = (
        payload.product_name
        if "product_name" in fields_set and payload.product_name is not None
        else existing["product_name"]
    )
    next_category = (
        payload.category
        if "category" in fields_set and payload.category is not None
        else existing["category"]
    )
    next_price = (
        payload.price
        if "price" in fields_set and payload.price is not None
        else int(existing["price"])
    )
    next_desc = (
        payload.short_desc
        if "short_desc" in fields_set and payload.short_desc is not None
        else existing["short_desc"]
    )
    next_image_url = (
        payload.image_url
        if "image_url" in fields_set
        else existing["image_url"]
    )
    next_is_active = (
        payload.is_active
        if "is_active" in fields_set and payload.is_active is not None
        else bool(existing["is_active"])
    )

    try:
        updated_row = db.execute(
            text("""
                UPDATE schema_oltp.products
                SET product_name = :product_name,
                    category = :category,
                    price = :price,
                    short_desc = :short_desc,
                    image_url = :image_url,
                    is_active = :is_active
                WHERE product_id = :product_id
                RETURNING product_id, product_name, category, price, short_desc, image_url, is_active
            """),
            {
                "product_id": product_id,
                "product_name": next_name,
                "category": next_category,
                "price": next_price,
                "short_desc": next_desc,
                "image_url": next_image_url,
                "is_active": next_is_active,
            },
        ).mappings().first()
        assert updated_row is not None

        db.execute(
            text("""
                UPDATE schema_dwh.dim_products
                SET product_name = :product_name,
                    category = :category,
                    unit_price = :unit_price
                WHERE product_id = :product_id
            """),
            {
                "product_id": product_id,
                "product_name": next_name,
                "category": next_category,
                "unit_price": next_price,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Gagal memperbarui menu di database: {exc}",
        )

    return _build_product_out(dict(updated_row))


@app.delete("/api/admin/products/{product_id}", response_model=DeleteProductResponse)
def delete_admin_product(
    product_id: int,
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> DeleteProductResponse:
    existing = db.execute(
        text("SELECT product_id, product_name FROM schema_oltp.products WHERE product_id = :product_id"),
        {"product_id": product_id},
    ).mappings().first()
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Menu dengan ID {product_id} tidak ditemukan.",
        )

    has_transactions = bool(
        db.execute(
            text("SELECT EXISTS(SELECT 1 FROM schema_oltp.order_items WHERE product_id = :product_id)"),
            {"product_id": product_id},
        ).scalar()
    )

    try:
        if has_transactions:
            db.execute(
                text("UPDATE schema_oltp.products SET is_active = FALSE WHERE product_id = :product_id"),
                {"product_id": product_id},
            )
            db.commit()
            return DeleteProductResponse(
                product_id=product_id,
                deleted=False,
                soft_deleted=True,
                is_active=False,
                message=f'Menu "{existing["product_name"]}" dinonaktifkan demi menjaga integritas riwayat transaksi.',
            )

        db.execute(
            text("DELETE FROM schema_dwh.dim_products WHERE product_id = :product_id"),
            {"product_id": product_id},
        )
        db.execute(
            text("DELETE FROM schema_oltp.products WHERE product_id = :product_id"),
            {"product_id": product_id},
        )
        db.commit()
        return DeleteProductResponse(
            product_id=product_id,
            deleted=True,
            soft_deleted=False,
            is_active=False,
            message=f'Menu "{existing["product_name"]}" berhasil dihapus permanen.',
        )
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Gagal menghapus menu dari database: {exc}",
        )


@app.get("/api/recommendations", response_model=RecommendationsResponse)
def recommendations(
    time_slot: Optional[str] = Query(default=None),
    day_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> RecommendationsResponse:
    try:
        data = get_recommendations(db, time_slot=time_slot, day_type=day_type)
        return RecommendationsResponse(**data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@app.post("/api/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(payload: CreateOrderRequest, db: Session = Depends(get_db)) -> OrderOut:
    # Aggregate quantities if the same product_id appears more than once
    qty_by_product: dict[int, int] = defaultdict(int)
    ordered_product_ids: list[int] = []
    for item in payload.items:
        if item.product_id not in qty_by_product:
            ordered_product_ids.append(item.product_id)
        qty_by_product[item.product_id] += item.qty

    product_rows = db.execute(
        text("""
            SELECT product_id, product_name, category, price
            FROM schema_oltp.products
            WHERE product_id = ANY(:product_ids)
              AND COALESCE(is_active, TRUE) = TRUE
        """),
        {"product_ids": ordered_product_ids},
    ).mappings().all()

    prod_map = {int(r["product_id"]): dict(r) for r in product_rows}
    missing_ids = [pid for pid in ordered_product_ids if pid not in prod_map]
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Produk dengan ID {missing_ids} tidak ditemukan.",
        )

    total_amount = 0
    prepared_items: list[dict] = []
    for pid in ordered_product_ids:
        prod = prod_map[pid]
        qty = qty_by_product[pid]
        unit_price = int(prod["price"])
        subtotal = unit_price * qty
        total_amount += subtotal
        prepared_items.append(
            {
                "product_id": pid,
                "product_name": prod["product_name"],
                "qty": qty,
                "unit_price": unit_price,
                "subtotal": subtotal,
            }
        )

    is_paid = (payload.payment_method == "QRIS") or payload.paid_immediately
    order_status = "PAID" if is_paid else "UNPAID"

    amount_paid_val: Optional[int] = None
    change_amount_val: Optional[int] = None
    if payload.payment_method == "QRIS":
        amount_paid_val = total_amount
        change_amount_val = 0
    elif payload.payment_method == "CASH" and payload.paid_immediately and payload.amount_paid is not None:
        if payload.amount_paid < total_amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Nominal uang dibayar ({int(payload.amount_paid)}) kurang dari total tagihan ({total_amount}).",
            )
        amount_paid_val = int(round(payload.amount_paid))
        change_amount_val = amount_paid_val - total_amount

    inserted_order = None
    for attempt in range(5):
        order_code = _generate_next_order_code(db)
        if attempt > 0:
            # Disambiguate concurrent collisions with an incremented numeric suffix
            prefix, seq_str = order_code.rsplit("-", 1)
            order_code = f"{prefix}-{int(seq_str) + attempt:04d}"
        try:
            inserted_order = db.execute(
                text("""
                    INSERT INTO schema_oltp.orders
                    (order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at)
                    VALUES (
                        :order_code,
                        :customer_name,
                        :table_note,
                        :payment_method,
                        :total_amount,
                        :amount_paid,
                        :change_amount,
                        :status,
                        NOW(),
                        CASE WHEN :is_paid THEN NOW() ELSE NULL END
                    )
                    RETURNING order_id, order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at
                """),
                {
                    "order_code": order_code,
                    "customer_name": payload.customer_name,
                    "table_note": payload.table_number,
                    "payment_method": payload.payment_method,
                    "total_amount": total_amount,
                    "amount_paid": amount_paid_val,
                    "change_amount": change_amount_val,
                    "status": order_status,
                    "is_paid": is_paid,
                },
            ).mappings().first()
            break
        except IntegrityError:
            db.rollback()
            if attempt == 4:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Gagal membuat kode pesanan unik. Silakan coba lagi.",
                )

    assert inserted_order is not None
    order_id = int(inserted_order["order_id"])

    db.execute(
        text("""
            INSERT INTO schema_oltp.order_items (order_id, product_id, quantity, subtotal)
            VALUES (:order_id, :product_id, :quantity, :subtotal)
        """),
        [
            {
                "order_id": order_id,
                "product_id": item["product_id"],
                "quantity": item["qty"],
                "subtotal": item["subtotal"],
            }
            for item in prepared_items
        ],
    )
    db.commit()

    items_out = [OrderItemOut(**item) for item in prepared_items]
    return _build_order_out(dict(inserted_order), items_out)


def _auto_expire_unpaid_orders(db: Session) -> None:
    db.execute(
        text("""
            UPDATE schema_oltp.orders
            SET status = 'CANCELLED'
            WHERE status = 'UNPAID'
              AND created_at < NOW() - INTERVAL '15 minutes'
        """)
    )
    db.commit()


@app.get("/api/orders/{order_code}", response_model=OrderOut)
def get_order_by_code(order_code: str, db: Session = Depends(get_db)) -> OrderOut:
    _auto_expire_unpaid_orders(db)

    order_row = db.execute(
        text("""
            SELECT order_id, order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at
            FROM schema_oltp.orders
            WHERE order_code = :order_code
        """),
        {"order_code": order_code.strip()},
    ).mappings().first()

    if order_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pesanan dengan kode '{order_code}' tidak ditemukan.",
        )

    order_id = int(order_row["order_id"])
    items_map = _fetch_order_items_map(db, [order_id])
    return _build_order_out(dict(order_row), items_map.get(order_id, []))


@app.get("/api/staff/orders", response_model=list[OrderOut])
def list_staff_orders(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=200, ge=1, le=500),
    _: str = Depends(require_staff_pin),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    _auto_expire_unpaid_orders(db)

    params: dict = {"limit": limit}
    where_clause = ""
    if status_filter is not None:
        normalized_status = status_filter.strip().upper()
        if normalized_status not in ("PAID", "UNPAID", "CANCELLED"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Parameter status harus 'PAID', 'UNPAID', atau 'CANCELLED'.",
            )
        where_clause = "WHERE status = :status_filter"
        params["status_filter"] = normalized_status

    order_rows = db.execute(
        text(f"""
            SELECT order_id, order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at
            FROM schema_oltp.orders
            {where_clause}
            ORDER BY CASE WHEN status = 'UNPAID' THEN 0 ELSE 1 END, created_at DESC, order_id DESC
            LIMIT :limit
        """),
        params,
    ).mappings().all()

    order_ids = [int(r["order_id"]) for r in order_rows]
    items_map = _fetch_order_items_map(db, order_ids)
    return [
        _build_order_out(dict(r), items_map.get(int(r["order_id"]), []))
        for r in order_rows
    ]


@app.patch("/api/staff/orders/{order_id}/confirm", response_model=OrderOut)
def confirm_order_payment(
    order_id: int,
    _: str = Depends(require_staff_pin),
    db: Session = Depends(get_db),
) -> OrderOut:
    existing = db.execute(
        text("""
            SELECT order_id, status, (created_at < NOW() - INTERVAL '15 minutes') AS is_expired
            FROM schema_oltp.orders
            WHERE order_id = :order_id
        """),
        {"order_id": order_id},
    ).mappings().first()
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pesanan dengan ID {order_id} tidak ditemukan.",
        )
    if existing["status"] == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesanan yang sudah dibatalkan tidak dapat dikonfirmasi lunas.",
        )
    if existing["status"] == "UNPAID" and bool(existing["is_expired"]):
        db.execute(
            text("UPDATE schema_oltp.orders SET status = 'CANCELLED' WHERE order_id = :order_id"),
            {"order_id": order_id},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesanan telah melewati batas waktu pembayaran 15 menit (kedaluwarsa) dan otomatis dibatalkan.",
        )

    updated_order = db.execute(
        text("""
            UPDATE schema_oltp.orders
            SET status = 'PAID',
                paid_at = COALESCE(paid_at, NOW())
            WHERE order_id = :order_id
            RETURNING order_id, order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at
        """),
        {"order_id": order_id},
    ).mappings().first()
    db.commit()

    assert updated_order is not None
    items_map = _fetch_order_items_map(db, [order_id])
    return _build_order_out(dict(updated_order), items_map.get(order_id, []))


@app.patch("/api/staff/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_staff_order(
    order_id: int,
    _: str = Depends(require_staff_pin),
    db: Session = Depends(get_db),
) -> OrderOut:
    existing = db.execute(
        text("""
            SELECT order_id, status, (created_at < NOW() - INTERVAL '15 minutes') AS is_expired
            FROM schema_oltp.orders
            WHERE order_id = :order_id
        """),
        {"order_id": order_id},
    ).mappings().first()
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pesanan dengan ID {order_id} tidak ditemukan.",
        )
    if existing["status"] == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesanan sudah berstatus dibatalkan.",
        )
    if existing["status"] != "UNPAID":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hanya pesanan berstatus UNPAID yang dapat dibatalkan.",
        )
    if bool(existing["is_expired"]):
        db.execute(
            text("UPDATE schema_oltp.orders SET status = 'CANCELLED' WHERE order_id = :order_id"),
            {"order_id": order_id},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesanan sudah kedaluwarsa (> 15 menit) dan otomatis dibatalkan.",
        )

    updated_order = db.execute(
        text("""
            UPDATE schema_oltp.orders
            SET status = 'CANCELLED'
            WHERE order_id = :order_id
            RETURNING order_id, order_code, customer_name, table_note, payment_method, total_amount, amount_paid, change_amount, status, created_at, paid_at
        """),
        {"order_id": order_id},
    ).mappings().first()
    db.commit()

    assert updated_order is not None
    items_map = _fetch_order_items_map(db, [order_id])
    return _build_order_out(dict(updated_order), items_map.get(order_id, []))


@app.get("/api/admin/analytics", response_model=AnalyticsResponse)
def admin_analytics(
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> AnalyticsResponse:
    kpi_row = db.execute(
        text("""
            SELECT
                COALESCE(SUM(CASE WHEN status = 'PAID' THEN total_amount ELSE 0 END), 0) AS total_revenue_paid,
                COUNT(*) FILTER (WHERE status = 'PAID') AS total_orders_paid,
                COUNT(*) FILTER (WHERE status = 'UNPAID') AS total_orders_unpaid
            FROM schema_oltp.orders
        """)
    ).mappings().first()

    total_rev = int(kpi_row["total_revenue_paid"]) if kpi_row else 0
    total_paid = int(kpi_row["total_orders_paid"]) if kpi_row else 0
    total_unpaid = int(kpi_row["total_orders_unpaid"]) if kpi_row else 0
    aov = round(total_rev / total_paid, 2) if total_paid > 0 else 0.0

    slot_rows = db.execute(
        text("""
            SELECT
                time_slot,
                day_type,
                COALESCE(SUM(total_qty), 0) AS total_qty,
                COALESCE(SUM(total_revenue), 0) AS total_revenue,
                COALESCE(SUM(order_count), 0) AS order_count
            FROM schema_datamart.dm_hourly_product_sales
            GROUP BY time_slot, day_type
        """)
    ).mappings().all()

    slot_agg = [
        TimeSlotAggregationOut(
            time_slot=r["time_slot"],
            slot_order=SLOT_ORDER_MAP.get(r["time_slot"], 99),
            day_type=r["day_type"],
            total_qty=int(r["total_qty"]),
            total_revenue=int(r["total_revenue"]),
            order_count=int(r["order_count"]),
        )
        for r in slot_rows
    ]
    slot_agg.sort(key=lambda x: (x.slot_order, x.day_type))

    product_rows = db.execute(
        text("""
            SELECT
                p.product_id,
                p.product_name,
                p.category,
                p.price,
                COALESCE(SUM(dm.total_qty), 0) AS total_qty,
                COALESCE(SUM(dm.total_revenue), 0) AS total_revenue,
                COALESCE(SUM(dm.order_count), 0) AS order_count
            FROM schema_oltp.products p
            LEFT JOIN schema_datamart.dm_hourly_product_sales dm
                ON dm.product_id = p.product_id
            GROUP BY p.product_id, p.product_name, p.category, p.price
            ORDER BY total_qty DESC, p.product_id ASC
        """)
    ).mappings().all()

    product_summary = [
        ProductSalesSummaryOut(
            product_id=int(r["product_id"]),
            product_name=r["product_name"],
            category=r["category"],
            price=int(r["price"]),
            total_qty=int(r["total_qty"]),
            total_revenue=int(r["total_revenue"]),
            order_count=int(r["order_count"]),
        )
        for r in product_rows
    ]

    rec_rows = db.execute(
        text("""
            SELECT rec_id, time_slot, day_type, rank_order, product_id, product_name, category, decay_score, promo_tagline, updated_at
            FROM schema_datamart.final_recommendations
        """)
    ).mappings().all()

    final_recs = [
        FinalRecommendationRowOut(
            rec_id=int(r["rec_id"]),
            time_slot=r["time_slot"],
            day_type=r["day_type"],
            rank_order=int(r["rank_order"]),
            product_id=int(r["product_id"]),
            product_name=r["product_name"],
            category=r["category"],
            decay_score=float(r["decay_score"]),
            promo_tagline=r["promo_tagline"],
            updated_at=r["updated_at"],
        )
        for r in rec_rows
    ]
    final_recs.sort(key=lambda x: (SLOT_ORDER_MAP.get(x.time_slot, 99), x.day_type, x.rank_order))

    return AnalyticsResponse(
        kpi=AnalyticsKPI(
            total_revenue_paid=total_rev,
            total_orders_paid=total_paid,
            average_order_value=aov,
            total_orders_unpaid=total_unpaid,
        ),
        time_slot_aggregation=slot_agg,
        product_sales_summary=product_summary,
        final_recommendations=final_recs,
    )


@app.post("/api/admin/refresh-pipeline", response_model=RefreshPipelineResponse)
def refresh_pipeline(
    _: str = Depends(require_admin_pin),
    db: Session = Depends(get_db),
) -> RefreshPipelineResponse:
    result = run_refresh_pipeline(db)
    return RefreshPipelineResponse(**result)
