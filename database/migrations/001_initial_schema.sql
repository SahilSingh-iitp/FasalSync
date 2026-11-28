CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(30),
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('farmer','buyer','admin')),
  location VARCHAR(220),
  business_name VARCHAR(180),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES users(id),
  crop VARCHAR(120) NOT NULL,
  description TEXT,
  quantity NUMERIC(14,2) NOT NULL CHECK (quantity > 0),
  unit VARCHAR(20) NOT NULL DEFAULT 'kg',
  grade VARCHAR(60) NOT NULL DEFAULT 'standard',
  location VARCHAR(220) NOT NULL,
  price_per_unit NUMERIC(14,2) NOT NULL CHECK (price_per_unit >= 0),
  available_until DATE,
  image_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','sold_out')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS demand_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES users(id),
  crop VARCHAR(120) NOT NULL,
  requested_quantity NUMERIC(14,2) NOT NULL CHECK (requested_quantity > 0),
  accepted_quantity NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (accepted_quantity >= 0),
  unit VARCHAR(20) NOT NULL DEFAULT 'kg',
  grade VARCHAR(60) NOT NULL DEFAULT 'standard',
  delivery_location VARCHAR(220) NOT NULL,
  max_price_per_unit NUMERIC(14,2),
  required_by DATE,
  allow_partial BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','partially_fulfilled','fulfilled','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (accepted_quantity <= requested_quantity)
);

CREATE TABLE IF NOT EXISTS fulfilment_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demand_order_id UUID NOT NULL REFERENCES demand_orders(id),
  farmer_id UUID NOT NULL REFERENCES users(id),
  product_id UUID REFERENCES products(id),
  offered_quantity NUMERIC(14,2) NOT NULL CHECK (offered_quantity > 0),
  price_per_unit NUMERIC(14,2) NOT NULL CHECK (price_per_unit >= 0),
  message TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demand_order_id UUID NOT NULL REFERENCES demand_orders(id),
  offer_id UUID NOT NULL UNIQUE REFERENCES fulfilment_offers(id),
  buyer_id UUID NOT NULL REFERENCES users(id),
  farmer_id UUID NOT NULL REFERENCES users(id),
  quantity NUMERIC(14,2) NOT NULL CHECK (quantity > 0),
  price_per_unit NUMERIC(14,2) NOT NULL CHECK (price_per_unit >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  reviewer_id UUID NOT NULL REFERENCES users(id),
  reviewee_id UUID NOT NULL REFERENCES users(id),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(transaction_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_products_crop_status ON products(crop, status);
CREATE INDEX IF NOT EXISTS idx_products_farmer ON products(farmer_id);
CREATE INDEX IF NOT EXISTS idx_demands_crop_status ON demand_orders(crop, status);
CREATE INDEX IF NOT EXISTS idx_offers_demand ON fulfilment_offers(demand_order_id);
