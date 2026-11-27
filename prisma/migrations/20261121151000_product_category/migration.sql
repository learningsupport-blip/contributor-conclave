CREATE TYPE "ProductCategory" AS ENUM ('NIAT', 'NON_NIAT', 'GENERAL');

ALTER TABLE "products"
  ADD COLUMN "category" "ProductCategory" NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN "associate_all_campuses" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "profile_verification_enabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "products" ALTER COLUMN "category" DROP DEFAULT;

CREATE INDEX "products_category_idx" ON "products"("category");

CREATE TABLE "product_universities" (
    "product_id" UUID NOT NULL,
    "university_id" UUID NOT NULL,

    CONSTRAINT "product_universities_pkey" PRIMARY KEY ("product_id", "university_id")
);

CREATE TABLE "product_batches" (
    "product_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,

    CONSTRAINT "product_batches_pkey" PRIMARY KEY ("product_id", "batch_id")
);

CREATE INDEX "product_universities_university_id_idx" ON "product_universities"("university_id");
CREATE INDEX "product_batches_batch_id_idx" ON "product_batches"("batch_id");

ALTER TABLE "product_universities" ADD CONSTRAINT "product_universities_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_universities" ADD CONSTRAINT "product_universities_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_batches" ADD CONSTRAINT "product_batches_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_batches" ADD CONSTRAINT "product_batches_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
