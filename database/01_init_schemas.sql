-- Kala Seduh: Inisialisasi 4 Schema Data Architecture & Seed Data Awal
-- Arsitektur: schema_oltp -> schema_staging -> schema_dwh -> schema_datamart

CREATE SCHEMA IF NOT EXISTS schema_oltp;
CREATE SCHEMA IF NOT EXISTS schema_staging;
CREATE SCHEMA IF NOT EXISTS schema_dwh;
CREATE SCHEMA IF NOT EXISTS schema_datamart;

-- ============================================================================
-- SCHEMA 1: OLTP (Transactional Source)
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_oltp.users (
    user_id         SERIAL PRIMARY KEY,
    username        VARCHAR(50) UNIQUE NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'CASHIER' CHECK (role IN ('ADMIN', 'CASHIER')),
    pin_code        VARCHAR(20) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schema_oltp.products (
    product_id      SERIAL PRIMARY KEY,
    product_name    VARCHAR(120) NOT NULL,
    category        VARCHAR(50) NOT NULL,
    price           INTEGER NOT NULL CHECK (price >= 0),
    stock           INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    sku_code        VARCHAR(20) UNIQUE NOT NULL,
    short_desc      TEXT NOT NULL,
    image_url       TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_oltp.orders (
    order_id        SERIAL PRIMARY KEY,
    order_code      VARCHAR(24) UNIQUE NOT NULL,
    customer_name   VARCHAR(100) NOT NULL,
    table_note      VARCHAR(50) DEFAULT 'Takeaway',
    payment_method  VARCHAR(20) NOT NULL CHECK (payment_method IN ('QRIS', 'CASH')),
    total_amount    INTEGER NOT NULL CHECK (total_amount >= 0),
    amount_paid     INTEGER CHECK (amount_paid >= 0),
    change_amount   INTEGER CHECK (change_amount >= 0),
    status          VARCHAR(30) NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('PAID', 'UNPAID', 'CANCELLED')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at         TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS schema_oltp.order_items (
    item_id         SERIAL PRIMARY KEY,
    order_id        INTEGER NOT NULL REFERENCES schema_oltp.orders(order_id) ON DELETE CASCADE,
    product_id      INTEGER NOT NULL REFERENCES schema_oltp.products(product_id),
    quantity        INTEGER NOT NULL CHECK (quantity > 0),
    subtotal        INTEGER NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_oltp_orders_created_at ON schema_oltp.orders(created_at);
CREATE INDEX IF NOT EXISTS idx_oltp_orders_status ON schema_oltp.orders(status);
CREATE INDEX IF NOT EXISTS idx_oltp_order_items_order_id ON schema_oltp.order_items(order_id);

-- ============================================================================
-- SCHEMA 2: STAGING (Raw Landing Area)
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_staging.stg_orders (
    order_id        INTEGER NOT NULL,
    order_code      VARCHAR(24) NOT NULL,
    customer_name   VARCHAR(100) NOT NULL,
    table_note      VARCHAR(50),
    payment_method  VARCHAR(20) NOT NULL,
    total_amount    INTEGER NOT NULL,
    status          VARCHAR(30) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL,
    paid_at         TIMESTAMPTZ,
    loaded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schema_staging.stg_order_items (
    item_id         INTEGER NOT NULL,
    order_id        INTEGER NOT NULL,
    product_id      INTEGER NOT NULL,
    quantity        INTEGER NOT NULL,
    subtotal        INTEGER NOT NULL,
    loaded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SCHEMA 3: DATA WAREHOUSE (Star Schema)
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_dwh.dim_products (
    product_key     SERIAL PRIMARY KEY,
    product_id      INTEGER UNIQUE NOT NULL,
    product_name    VARCHAR(120) NOT NULL,
    category        VARCHAR(50) NOT NULL,
    sku_code        VARCHAR(20) NOT NULL,
    unit_price      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_dwh.dim_time (
    hour_num        SMALLINT PRIMARY KEY CHECK (hour_num BETWEEN 0 AND 23),
    time_slot       VARCHAR(20) NOT NULL,
    slot_order      SMALLINT NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_dwh.dim_date (
    date_key        INTEGER PRIMARY KEY,
    full_date       DATE UNIQUE NOT NULL,
    day_of_week     SMALLINT NOT NULL,
    day_type        VARCHAR(15) NOT NULL CHECK (day_type IN ('Weekday', 'Weekend')),
    month_key       CHAR(7) NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_dwh.fact_sales (
    sales_id        BIGSERIAL PRIMARY KEY,
    order_id        INTEGER NOT NULL,
    item_id         INTEGER NOT NULL,
    product_key     INTEGER NOT NULL REFERENCES schema_dwh.dim_products(product_key),
    date_key        INTEGER NOT NULL REFERENCES schema_dwh.dim_date(date_key),
    hour_num        SMALLINT NOT NULL REFERENCES schema_dwh.dim_time(hour_num),
    quantity        INTEGER NOT NULL,
    subtotal        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dwh_fact_sales_date_hour ON schema_dwh.fact_sales(date_key, hour_num);

-- ============================================================================
-- SCHEMA 4: DATA MART & AI RECOMMENDATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS schema_datamart.dm_hourly_product_sales (
    id              SERIAL PRIMARY KEY,
    month_key       CHAR(7) NOT NULL,
    time_slot       VARCHAR(20) NOT NULL,
    day_type        VARCHAR(15) NOT NULL,
    product_id      INTEGER NOT NULL,
    product_name    VARCHAR(120) NOT NULL,
    category        VARCHAR(50) NOT NULL,
    total_qty       INTEGER NOT NULL,
    total_revenue   INTEGER NOT NULL,
    order_count     INTEGER NOT NULL,
    UNIQUE (month_key, time_slot, day_type, product_id)
);

CREATE TABLE IF NOT EXISTS schema_datamart.final_recommendations (
    rec_id          SERIAL PRIMARY KEY,
    time_slot       VARCHAR(20) NOT NULL,
    day_type        VARCHAR(15) NOT NULL,
    rank_order      SMALLINT NOT NULL CHECK (rank_order BETWEEN 1 AND 6),
    product_id      INTEGER NOT NULL,
    product_name    VARCHAR(120) NOT NULL,
    category        VARCHAR(50) NOT NULL,
    decay_score     NUMERIC(10, 4) NOT NULL,
    promo_tagline   TEXT NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (time_slot, day_type, rank_order)
);

-- ============================================================================
-- SEED DATA AWAL: Akun Kasir/Admin, 8 Produk Kala Seduh, & 24 Jam dim_time
-- ============================================================================
INSERT INTO schema_oltp.users (username, full_name, role, pin_code)
VALUES
    ('admin', 'Kepala Gerai Kala Seduh', 'ADMIN', '123456'),
    ('kasir1', 'Kasir Utama', 'CASHIER', '112233')
ON CONFLICT (username) DO NOTHING;

INSERT INTO schema_oltp.products (product_id, product_name, category, price, stock, sku_code, short_desc)
VALUES
    (1, 'Roti Bakar Cokelat Keju', 'Roti', 15000, 35, 'KS-01', 'Roti panggang mentega dengan lelehan cokelat dan keju parut.'),
    (2, 'Croissant Butter Original', 'Pastry', 18000, 30, 'KS-02', 'Pastry berlapis renyah dengan aroma mentega panggang.'),
    (3, 'Kopi Susu Gula Aren', 'Kopi', 18000, 50, 'KS-03', 'Espresso house blend dengan susu segar dan gula aren organik.'),
    (4, 'Americano Iced', 'Kopi', 15000, 45, 'KS-04', 'Ekstraksi espresso ganda disajikan dingin menyegarkan.'),
    (5, 'Matcha Latte Iced', 'Non-Kopi', 20000, 40, 'KS-05', 'Bubuk matcha panggang lembut berpadu susu segar dingin.'),
    (6, 'Cokelat Klasik Dingin', 'Non-Kopi', 17000, 35, 'KS-06', 'Minuman cokelat pekat dengan tekstur lembut dan tidak terlalu manis.'),
    (7, 'Donat Gula Salju (Isi 3)', 'Pastry', 14000, 25, 'KS-07', 'Tiga buah donat kentang empuk dengan taburan gula halus.'),
    (8, 'Dimsum Ayam Mentai', 'Camilan', 22000, 30, 'KS-08', 'Dimsum ayam kukus dengan saus mentai panggang gurih.')
ON CONFLICT (sku_code) DO UPDATE
SET product_name = EXCLUDED.product_name,
    category = EXCLUDED.category,
    price = EXCLUDED.price,
    short_desc = EXCLUDED.short_desc;

SELECT setval(pg_get_serial_sequence('schema_oltp.products', 'product_id'), COALESCE(MAX(product_id), 1))
FROM schema_oltp.products;

INSERT INTO schema_dwh.dim_products (product_id, product_name, category, sku_code, unit_price)
SELECT product_id, product_name, category, sku_code, price
FROM schema_oltp.products
ON CONFLICT (product_id) DO UPDATE
SET product_name = EXCLUDED.product_name,
    category = EXCLUDED.category,
    sku_code = EXCLUDED.sku_code,
    unit_price = EXCLUDED.unit_price;

INSERT INTO schema_dwh.dim_time (hour_num, time_slot, slot_order)
SELECT
    h AS hour_num,
    CASE
        WHEN h BETWEEN 5 AND 10 THEN 'Pagi'
        WHEN h BETWEEN 11 AND 14 THEN 'Siang'
        WHEN h BETWEEN 15 AND 18 THEN 'Sore'
        WHEN h BETWEEN 19 AND 23 THEN 'Malam'
        ELSE 'Dini Hari'
    END AS time_slot,
    CASE
        WHEN h BETWEEN 5 AND 10 THEN 1
        WHEN h BETWEEN 11 AND 14 THEN 2
        WHEN h BETWEEN 15 AND 18 THEN 3
        WHEN h BETWEEN 19 AND 23 THEN 4
        ELSE 5
    END AS slot_order
FROM generate_series(0, 23) AS h
ON CONFLICT (hour_num) DO UPDATE
SET time_slot = EXCLUDED.time_slot,
    slot_order = EXCLUDED.slot_order;