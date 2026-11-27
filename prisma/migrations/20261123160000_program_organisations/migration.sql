CREATE TABLE "program_organisations" (
    "program_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,

    CONSTRAINT "program_organisations_pkey" PRIMARY KEY ("program_id", "organisation_id")
);

CREATE INDEX "program_organisations_organisation_id_idx" ON "program_organisations"("organisation_id");

ALTER TABLE "program_organisations" ADD CONSTRAINT "program_organisations_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_organisations" ADD CONSTRAINT "program_organisations_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
