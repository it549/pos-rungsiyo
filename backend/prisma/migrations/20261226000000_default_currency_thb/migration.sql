-- The company trades in Thai baht. Existing shop settings are left as they are.
ALTER TABLE "ShopSettings" ALTER COLUMN "currencyCode" SET DEFAULT 'THB',
ALTER COLUMN "currencySymbol" SET DEFAULT '฿';
