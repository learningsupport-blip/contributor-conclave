CREATE TABLE "prep_submissions" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "student_id" UUID,
    "mentor_id" UUID,
    "github_pr_url" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "raised_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prep_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prep_submissions_github_pr_url_key" ON "prep_submissions"("github_pr_url");

CREATE INDEX "prep_submissions_program_id_student_id_idx" ON "prep_submissions"("program_id", "student_id");

CREATE INDEX "prep_submissions_program_id_mentor_id_idx" ON "prep_submissions"("program_id", "mentor_id");

CREATE INDEX "prep_submissions_organisation_id_idx" ON "prep_submissions"("organisation_id");

ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_one_participant" CHECK (
    ("student_id" IS NOT NULL AND "mentor_id" IS NULL) OR
    ("student_id" IS NULL AND "mentor_id" IS NOT NULL)
);

ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
