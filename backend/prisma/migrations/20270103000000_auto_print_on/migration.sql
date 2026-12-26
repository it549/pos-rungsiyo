-- Finishing a sale prints the receipt unless the shop turns it off.
ALTER TABLE "ShopSettings" ALTER COLUMN "autoPrintReceipt" SET DEFAULT true;
UPDATE "ShopSettings" SET "autoPrintReceipt" = true;
