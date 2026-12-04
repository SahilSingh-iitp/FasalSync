-- Accepted demand offers reserve a concrete farmer listing in the same
-- transaction that creates the fulfilment transaction. Historical accepted
-- offers keep NULL here and are deducted conservatively by availability reads.
ALTER TABLE fulfilment_offers
  ADD COLUMN IF NOT EXISTS inventory_reserved_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_offers_unreserved_accepted_product
  ON fulfilment_offers(product_id, farmer_id)
  WHERE status = 'accepted' AND inventory_reserved_at IS NULL;

-- Unit conversion can require more than two decimal places when a small kg
-- offer reserves stock listed in tonnes.
ALTER TABLE products
  ALTER COLUMN quantity TYPE NUMERIC(14,6);

-- Sold-out listings retain a zero balance; creation and offer validation still
-- require strictly positive available stock.
ALTER TABLE products
  DROP CONSTRAINT IF EXISTS products_quantity_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_quantity_nonnegative_check'
      AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_quantity_nonnegative_check CHECK (quantity >= 0);
  END IF;
END
$$;
