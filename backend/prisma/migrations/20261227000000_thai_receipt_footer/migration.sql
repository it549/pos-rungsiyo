-- New shops get a Thai thank-you line; existing footers are left as they are.
ALTER TABLE "ShopSettings" ALTER COLUMN "receiptFooter" SET DEFAULT 'ขอบคุณที่ใช้บริการ';
