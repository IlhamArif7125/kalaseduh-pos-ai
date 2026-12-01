-- Migrasi 04: Menambahkan kolom is_active pada tabel schema_oltp.products untuk soft delete dan toggle aktif/nonaktif
ALTER TABLE schema_oltp.products
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
