CREATE TABLE "program_enrollments" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "acknowledged_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_enrollments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "program_enrollments_student_id_program_id_key" ON "program_enrollments"("student_id", "program_id");
CREATE INDEX "program_enrollments_program_id_idx" ON "program_enrollments"("program_id");

ALTER TABLE "program_enrollments" ADD CONSTRAINT "program_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_enrollments" ADD CONSTRAINT "program_enrollments_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "student_program_organisations" (
    "enrollment_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_program_organisations_pkey" PRIMARY KEY ("enrollment_id", "organisation_id")
);

CREATE INDEX "student_program_organisations_organisation_id_idx" ON "student_program_organisations"("organisation_id");

ALTER TABLE "student_program_organisations" ADD CONSTRAINT "student_program_organisations_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_program_organisations" ADD CONSTRAINT "student_program_organisations_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
