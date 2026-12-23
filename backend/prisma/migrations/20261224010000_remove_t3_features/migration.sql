-- Removal of the sales-channel features (decision C-21).

-- Loyalty redemptions on existing bills stay part of the discount, so their
-- totals still add up once the loyalty columns are gone.
UPDATE "Invoice" SET "discountAmount" = "discountAmount" + "loyaltyDiscount" WHERE "loyaltyDiscount" > 0;

-- The "orders" permission went with online orders.
UPDATE "User" SET "permissions" = trim(both ',' from replace(',' || "permissions" || ',', ',orders,', ',')) WHERE "permissions" LIKE '%orders%';

-- DropForeignKey
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_orderId_fkey";

-- DropIndex
DROP INDEX "Invoice_paymentRef_key";

-- DropIndex
DROP INDEX "Invoice_apiKeyId_externalRef_key";

-- AlterTable
ALTER TABLE "ShopSettings" DROP COLUMN "fxRates",
DROP COLUMN "fxUpdatedAt",
DROP COLUMN "loyaltyEnabled",
DROP COLUMN "pointValue",
DROP COLUMN "pointsPerUnit",
DROP COLUMN "reportEmail",
DROP COLUMN "reportFrequency",
DROP COLUMN "reportLastSentAt",
DROP COLUMN "smtpConfigEnc",
DROP COLUMN "terminalConfigEnc",
DROP COLUMN "terminalProvider",
DROP COLUMN "upiId";

-- AlterTable
ALTER TABLE "Customer" DROP COLUMN "loyaltyPoints";

-- AlterTable
ALTER TABLE "Invoice" DROP COLUMN "apiKeyId",
DROP COLUMN "externalRef",
DROP COLUMN "loyaltyDiscount",
DROP COLUMN "payAmount",
DROP COLUMN "payCurrency",
DROP COLUMN "payRate",
DROP COLUMN "paymentRef",
DROP COLUMN "pointsEarned",
DROP COLUMN "pointsRedeemed",
DROP COLUMN "source";

-- DropTable
DROP TABLE "ApiKey";

-- DropTable
DROP TABLE "Announcement";

-- DropTable
DROP TABLE "Order";

-- DropTable
DROP TABLE "OrderItem";

-- DropTable
DROP TABLE "Integration";

