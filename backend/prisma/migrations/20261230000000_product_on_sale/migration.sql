-- A product can be paused: kept and restockable, but not sold for now.
ALTER TABLE "Product" ADD COLUMN "onSale" BOOLEAN NOT NULL DEFAULT true;

-- The company's export marks paused products with a leading "xxx". The name
-- itself stays as it is.
UPDATE "Product" SET "onSale" = false WHERE "name" ~ '^\s*[xX]{3,}';
