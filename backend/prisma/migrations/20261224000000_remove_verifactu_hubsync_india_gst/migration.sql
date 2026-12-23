-- The read-only "franchisor" role is gone with Hub Sync. Without this, such an
-- account would be treated as ordinary staff, so switch it off instead.
UPDATE "User" SET "active" = false, "role" = 'cashier', "tokenVersion" = "tokenVersion" + 1 WHERE "role" = 'franchisor';

-- DropForeignKey
ALTER TABLE "BranchDay" DROP CONSTRAINT "BranchDay_branchId_fkey";

-- DropForeignKey
ALTER TABLE "BranchStock" DROP CONSTRAINT "BranchStock_branchId_fkey";

-- DropForeignKey
ALTER TABLE "TransferItem" DROP CONSTRAINT "TransferItem_transferId_fkey";

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "hsn";

-- AlterTable
ALTER TABLE "ShopSettings" DROP COLUMN "panNumber",
DROP COLUMN "syncBranchCode",
DROP COLUMN "syncHubUrl",
DROP COLUMN "syncLastAt",
DROP COLUMN "syncRole",
DROP COLUMN "syncSecretEnc",
DROP COLUMN "vfCertEnc",
DROP COLUMN "vfCertExpires",
DROP COLUMN "vfCertPassEnc",
DROP COLUMN "vfCertSubject",
DROP COLUMN "vfEnabled",
DROP COLUMN "vfEnvironment",
DROP COLUMN "vfInstallation",
DROP COLUMN "vfNextNumber",
DROP COLUMN "vfNextRefundNumber",
DROP COLUMN "vfNif",
DROP COLUMN "vfSeries";

-- DropTable
DROP TABLE "AppliedTransfer";

-- DropTable
DROP TABLE "Branch";

-- DropTable
DROP TABLE "BranchDay";

-- DropTable
DROP TABLE "BranchStock";

-- DropTable
DROP TABLE "IfscCode";

-- DropTable
DROP TABLE "PinCode";

-- DropTable
DROP TABLE "TaxCode";

-- DropTable
DROP TABLE "Transfer";

-- DropTable
DROP TABLE "TransferItem";

-- DropTable
DROP TABLE "verifactu_records";
