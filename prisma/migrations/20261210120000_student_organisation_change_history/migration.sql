CREATE TABLE "student_organisation_changes" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_primary_organisation_id" UUID,
    "removed_secondary_organisation_id" UUID,
    "next_primary_organisation_id" UUID NOT NULL,
    "next_secondary_organisation_id" UUID NOT NULL,

    CONSTRAINT "student_organisation_changes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "student_organisation_change_pull_requests" (
    "id" UUID NOT NULL,
    "change_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "github_pr_url" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "prep_submission_id" UUID,
    "pr_submission_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_organisation_change_pull_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_organisation_changes_enrollment_id_changed_at_idx" ON "student_organisation_changes"("enrollment_id", "changed_at");

CREATE INDEX "student_organisation_changes_changed_by_id_idx" ON "student_organisation_changes"("changed_by_id");

CREATE INDEX "student_organisation_changes_removed_primary_organisation_id_idx" ON "student_organisation_changes"("removed_primary_organisation_id");

CREATE INDEX "student_organisation_changes_removed_secondary_organisation_id_idx" ON "student_organisation_changes"("removed_secondary_organisation_id");

CREATE INDEX "student_organisation_changes_next_primary_organisation_id_idx" ON "student_organisation_changes"("next_primary_organisation_id");

CREATE INDEX "student_organisation_changes_next_secondary_organisation_id_idx" ON "student_organisation_changes"("next_secondary_organisation_id");

CREATE INDEX "student_organisation_change_pull_requests_change_id_idx" ON "student_organisation_change_pull_requests"("change_id");

CREATE INDEX "student_organisation_change_pull_requests_organisation_id_idx" ON "student_organisation_change_pull_requests"("organisation_id");

CREATE INDEX "student_organisation_change_pull_requests_prep_submission_id_idx" ON "student_organisation_change_pull_requests"("prep_submission_id");

CREATE INDEX "student_organisation_change_pull_requests_pr_submission_id_idx" ON "student_organisation_change_pull_requests"("pr_submission_id");

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_removed_primary_organisation_id_fkey" FOREIGN KEY ("removed_primary_organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_removed_secondary_organisation_id_fkey" FOREIGN KEY ("removed_secondary_organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_next_primary_organisation_id_fkey" FOREIGN KEY ("next_primary_organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_changes" ADD CONSTRAINT "student_organisation_changes_next_secondary_organisation_id_fkey" FOREIGN KEY ("next_secondary_organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_change_pull_requests" ADD CONSTRAINT "student_organisation_change_pull_requests_change_id_fkey" FOREIGN KEY ("change_id") REFERENCES "student_organisation_changes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_organisation_change_pull_requests" ADD CONSTRAINT "student_organisation_change_pull_requests_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_organisation_change_pull_requests" ADD CONSTRAINT "student_organisation_change_pull_requests_prep_submission_id_fkey" FOREIGN KEY ("prep_submission_id") REFERENCES "prep_submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "student_organisation_change_pull_requests" ADD CONSTRAINT "student_organisation_change_pull_requests_pr_submission_id_fkey" FOREIGN KEY ("pr_submission_id") REFERENCES "pr_submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
