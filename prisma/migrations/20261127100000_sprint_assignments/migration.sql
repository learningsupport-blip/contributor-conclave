CREATE TABLE "sprint_assignments" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "month_id" UUID NOT NULL,
    "week_number" INTEGER NOT NULL,
    "submission_id" UUID NOT NULL,
    "raised_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sprint_assignments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sprint_assignments_submission_id_key" ON "sprint_assignments"("submission_id");

CREATE INDEX "sprint_assignments_enrollment_id_month_id_week_number_idx" ON "sprint_assignments"("enrollment_id", "month_id", "week_number");

ALTER TABLE "sprint_assignments" ADD CONSTRAINT "sprint_assignments_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sprint_assignments" ADD CONSTRAINT "sprint_assignments_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sprint_assignments" ADD CONSTRAINT "sprint_assignments_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "pr_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
