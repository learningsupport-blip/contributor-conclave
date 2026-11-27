ALTER TABLE "programs" ADD COLUMN "mentor_chooses_organisations" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "mentor_program_enrollments" (
    "id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_program_enrollments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mentor_program_organisations" (
    "enrollment_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_program_organisations_pkey" PRIMARY KEY ("enrollment_id","organisation_id")
);

CREATE UNIQUE INDEX "mentor_program_enrollments_mentor_id_program_id_key" ON "mentor_program_enrollments"("mentor_id", "program_id");
CREATE INDEX "mentor_program_enrollments_program_id_idx" ON "mentor_program_enrollments"("program_id");
CREATE INDEX "mentor_program_organisations_organisation_id_idx" ON "mentor_program_organisations"("organisation_id");

ALTER TABLE "mentor_program_enrollments" ADD CONSTRAINT "mentor_program_enrollments_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mentor_program_enrollments" ADD CONSTRAINT "mentor_program_enrollments_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mentor_program_organisations" ADD CONSTRAINT "mentor_program_organisations_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "mentor_program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mentor_program_organisations" ADD CONSTRAINT "mentor_program_organisations_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
