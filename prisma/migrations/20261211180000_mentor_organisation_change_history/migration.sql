CREATE TABLE "mentor_organisation_changes" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_organisation_changes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mentor_organisation_change_organisations" (
    "change_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "removed" BOOLEAN NOT NULL,

    CONSTRAINT "mentor_organisation_change_organisations_pkey" PRIMARY KEY ("change_id","organisation_id")
);

CREATE TABLE "mentor_organisation_change_pull_requests" (
    "id" UUID NOT NULL,
    "change_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "github_pr_url" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "raised_pull_request_id" UUID,
    "prep_submission_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_organisation_change_pull_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mentor_organisation_changes_enrollment_id_changed_at_idx" ON "mentor_organisation_changes"("enrollment_id", "changed_at");

CREATE INDEX "mentor_organisation_changes_changed_by_id_idx" ON "mentor_organisation_changes"("changed_by_id");

CREATE INDEX "mentor_organisation_change_organisations_organisation_id_idx" ON "mentor_organisation_change_organisations"("organisation_id");

CREATE INDEX "mentor_organisation_change_pull_requests_change_id_idx" ON "mentor_organisation_change_pull_requests"("change_id");

CREATE INDEX "mentor_organisation_change_pull_requests_organisation_id_idx" ON "mentor_organisation_change_pull_requests"("organisation_id");

CREATE INDEX "mentor_organisation_change_pull_requests_raised_pull_reques_idx" ON "mentor_organisation_change_pull_requests"("raised_pull_request_id");

CREATE INDEX "mentor_organisation_change_pull_requests_prep_submission_id_idx" ON "mentor_organisation_change_pull_requests"("prep_submission_id");

ALTER TABLE "mentor_organisation_changes" ADD CONSTRAINT "mentor_organisation_changes_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "mentor_program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_changes" ADD CONSTRAINT "mentor_organisation_changes_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_organisations" ADD CONSTRAINT "mentor_organisation_change_organisations_change_id_fkey" FOREIGN KEY ("change_id") REFERENCES "mentor_organisation_changes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_organisations" ADD CONSTRAINT "mentor_organisation_change_organisations_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_pull_requests" ADD CONSTRAINT "mentor_organisation_change_pull_requests_change_id_fkey" FOREIGN KEY ("change_id") REFERENCES "mentor_organisation_changes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_pull_requests" ADD CONSTRAINT "mentor_organisation_change_pull_requests_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_pull_requests" ADD CONSTRAINT "mentor_organisation_change_pull_requests_raised_pull_reque_fkey" FOREIGN KEY ("raised_pull_request_id") REFERENCES "mentor_raised_pull_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "mentor_organisation_change_pull_requests" ADD CONSTRAINT "mentor_organisation_change_pull_requests_prep_submission_i_fkey" FOREIGN KEY ("prep_submission_id") REFERENCES "prep_submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
