ALTER TABLE products DROP CONSTRAINT IF EXISTS products_quantity_check;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_quantity_nonnegative;
ALTER TABLE products ADD CONSTRAINT products_quantity_nonnegative CHECK (quantity >= 0);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES users(id),
  delivery_location VARCHAR(220) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed', 'confirmed', 'completed', 'cancelled')),
  total NUMERIC(14,2) NOT NULL CHECK (total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  farmer_id UUID NOT NULL REFERENCES users(id),
  crop VARCHAR(120) NOT NULL,
  quantity NUMERIC(14,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(20) NOT NULL,
  price_per_unit NUMERIC(14,2) NOT NULL CHECK (price_per_unit >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_buyer
  ON purchase_orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_farmer
  ON purchase_order_items(farmer_id, created_at DESC);
