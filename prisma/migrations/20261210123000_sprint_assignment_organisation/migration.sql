ALTER TABLE "sprint_assignments" ADD COLUMN "organisation_id" UUID;

CREATE INDEX "sprint_assignments_organisation_id_idx" ON "sprint_assignments"("organisation_id");

ALTER TABLE "sprint_assignments" ADD CONSTRAINT "sprint_assignments_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
