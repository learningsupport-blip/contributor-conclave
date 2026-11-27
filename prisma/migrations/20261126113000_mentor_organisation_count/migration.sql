ALTER TABLE "programs" ADD COLUMN "mentor_organisation_count" INTEGER NOT NULL DEFAULT 0;

UPDATE "programs"
SET "mentor_organisation_count" = 3
WHERE "mentor_chooses_organisations" = true;
