ALTER TABLE "student_profiles" ALTER COLUMN "niat_id" DROP NOT NULL;
ALTER TABLE "student_profiles" ALTER COLUMN "batch" DROP NOT NULL;
ALTER TABLE "student_profiles" ALTER COLUMN "university_name" DROP NOT NULL;

ALTER TABLE "student_profiles" ADD COLUMN "product_id" UUID;

CREATE INDEX "student_profiles_product_id_idx" ON "student_profiles"("product_id");

ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
