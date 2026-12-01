-- Migrasi 02: Menambahkan kolom image_url pada tabel schema_oltp.products
ALTER TABLE schema_oltp.products
ADD COLUMN IF NOT EXISTS image_url TEXT;
