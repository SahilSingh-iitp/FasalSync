-- Demo users use intentionally unusable password hashes.
-- Create real demo accounts through POST /api/auth/register.
INSERT INTO users (full_name,email,phone,password_hash,role,location)
VALUES
('Demo Farmer','farmer@example.test',NULL,'!register-through-api!','farmer','Patna'),
('Demo Buyer','buyer@example.test',NULL,'!register-through-api!','buyer','Patna')
ON CONFLICT (email) DO NOTHING;
