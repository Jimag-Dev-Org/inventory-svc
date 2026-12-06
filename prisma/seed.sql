-- Demo listings for dev. Run by the seed Job with the migration image:
--   prisma db execute --file prisma/seed.sql
-- Idempotent: rows that already exist (same VIN) are left alone, so a re-sync
-- never deletes or duplicates anything.
INSERT INTO "Car" (id, vin, make, model, year, "priceCents", mileage, color, condition, "updatedAt")
VALUES
  ('demo-camry-2019',  '1HGCM82633A004352', 'Toyota',     'Camry', 2019, 1650000, 42000, 'Silver', 'used', now()),
  ('demo-civic-2018',  '2HGES16555H123456', 'Honda',      'Civic', 2018, 1490000, 51000, 'Blue',   'used', now()),
  ('demo-jetta-2020',  '3VWFE21C04M000001', 'Volkswagen', 'Jetta', 2020, 1725000, 36000, 'White',  'used', now())
ON CONFLICT (vin) DO NOTHING;
