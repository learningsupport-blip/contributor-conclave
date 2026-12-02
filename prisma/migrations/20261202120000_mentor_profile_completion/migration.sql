ALTER TABLE "mentor_profiles" ALTER COLUMN "employee_id" DROP NOT NULL;
ALTER TABLE "mentor_profiles" ADD COLUMN "mobile_number" TEXT;
