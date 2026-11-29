-- Demo users use intentionally unusable password hashes.
-- Create real demo accounts through POST /api/auth/register.
INSERT INTO users (full_name,email,phone,password_hash,role,location)
VALUES
('Demo Farmer','farmer@example.test',NULL,'!register-through-api!','farmer','Patna'),
('Demo Buyer','buyer@example.test',NULL,'!register-through-api!','buyer','Patna')
ON CONFLICT (email) DO NOTHING;

-- Illustrative storefront inventory for local demos only.
INSERT INTO products
  (farmer_id, crop, description, quantity, unit, grade, location, price_per_unit)
SELECT u.id, sample.crop, sample.description, sample.quantity, sample.unit,
       sample.grade, sample.location, sample.price_per_unit
FROM users u
CROSS JOIN (VALUES
  ('Alphonso Mangoes', 'Sweet, fragrant mangoes harvested at peak ripeness.', 180, 'kg', 'premium', 'Ratnagiri, Maharashtra', 180),
  ('Heirloom Tomatoes', 'Vine-ripened mixed tomatoes for salads and cooking.', 95, 'kg', 'premium', 'Nashik, Maharashtra', 52),
  ('Red Onions', 'Firm, naturally cured red onions from this season.', 420, 'kg', 'standard', 'Lasalgaon, Maharashtra', 34),
  ('Baby Spinach', 'Tender leaves harvested fresh in the morning.', 55, 'kg', 'premium', 'Pune, Maharashtra', 68),
  ('Green Okra', 'Fresh, tender okra sorted by hand.', 70, 'kg', 'standard', 'Patna, Bihar', 42),
  ('Basmati Rice', 'Aromatic long-grain rice from a small family farm.', 32, 'quintal', 'premium', 'Karnal, Haryana', 7200),
  ('Hill Potatoes', 'Earthy, versatile potatoes grown in rich mountain soil.', 240, 'kg', 'standard', 'Shimla, Himachal Pradesh', 38),
  ('Robusta Bananas', 'Naturally ripened bunches, packed with care.', 130, 'kg', 'standard', 'Wayanad, Kerala', 48)
) AS sample(crop, description, quantity, unit, grade, location, price_per_unit)
WHERE u.email = 'farmer@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM products p
    WHERE p.farmer_id = u.id AND p.crop = sample.crop AND p.location = sample.location
  );
