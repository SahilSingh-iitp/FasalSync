ALTER TABLE purchase_order_items
  ADD COLUMN IF NOT EXISTS status VARCHAR(24) NOT NULL DEFAULT 'placed'
  CHECK (status IN ('placed', 'confirmed', 'completed', 'cancelled'));

CREATE INDEX IF NOT EXISTS idx_purchase_order_items_status
  ON purchase_order_items(status);
