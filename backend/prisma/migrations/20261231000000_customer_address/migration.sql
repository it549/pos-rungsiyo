ALTER TABLE "Customer" ADD COLUMN "address" TEXT, ADD COLUMN "branchCode" TEXT;
ALTER TABLE "Customer" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "Invoice" ADD COLUMN "customerAddress" TEXT, ADD COLUMN "customerBranch" TEXT;
