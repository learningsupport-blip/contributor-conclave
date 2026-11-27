ALTER TABLE "programs" ADD COLUMN "student_organisation_count" INTEGER NOT NULL DEFAULT 2;

ALTER TABLE "program_enrollments" ADD COLUMN "organisations_unlocked" BOOLEAN NOT NULL DEFAULT false;
