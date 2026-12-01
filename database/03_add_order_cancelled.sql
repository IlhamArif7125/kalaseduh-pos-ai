-- Migrasi 03: Memperbarui CHECK constraint status pada schema_oltp.orders agar mengizinkan 'CANCELLED'
DO $$
DECLARE
    constraint_rec RECORD;
BEGIN
    FOR constraint_rec IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'schema_oltp.orders'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%status%'
    LOOP
        EXECUTE format('ALTER TABLE schema_oltp.orders DROP CONSTRAINT %I', constraint_rec.conname);
    END LOOP;
END $$;

ALTER TABLE schema_oltp.orders
ADD CONSTRAINT orders_status_check CHECK (status IN ('PAID', 'UNPAID', 'CANCELLED'));
