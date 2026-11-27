CREATE TYPE "MentorKind" AS ENUM ('GSOC', 'EXTERNAL_GSOC', 'EX_GSOC');
CREATE TYPE "OrganisationRole" AS ENUM ('PRIMARY', 'SECONDARY');
CREATE TYPE "SessionAudience" AS ENUM ('ORGANISATION', 'INDIVIDUAL', 'GROUP', 'POD');

ALTER TABLE "mentor_profiles" ADD COLUMN "kind" "MentorKind" NOT NULL DEFAULT 'GSOC';

ALTER TABLE "pr_submissions" ADD COLUMN "merged_at" TIMESTAMP(3);

ALTER TABLE "programs" ADD COLUMN "reselection_open" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "program_enrollments" ADD COLUMN "reselection_open" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "student_program_organisations" ADD COLUMN "role" "OrganisationRole" NOT NULL DEFAULT 'PRIMARY';
WITH ranked AS (
    SELECT enrollment_id, organisation_id, row_number() OVER (PARTITION BY enrollment_id ORDER BY created_at, organisation_id) AS n
    FROM "student_program_organisations"
)
UPDATE "student_program_organisations" AS choice
SET "role" = 'SECONDARY'
FROM ranked
WHERE choice.enrollment_id = ranked.enrollment_id
  AND choice.organisation_id = ranked.organisation_id
  AND ranked.n > 1;
ALTER TABLE "student_program_organisations" ALTER COLUMN "role" DROP DEFAULT;
CREATE UNIQUE INDEX "student_program_organisations_enrollment_id_role_key" ON "student_program_organisations"("enrollment_id", "role");

CREATE TABLE "sprint_progress_grants" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "month_id" UUID NOT NULL,
    "granted_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sprint_progress_grants_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sprint_progress_grants_enrollment_id_month_id_key" ON "sprint_progress_grants"("enrollment_id", "month_id");
CREATE INDEX "sprint_progress_grants_month_id_idx" ON "sprint_progress_grants"("month_id");
CREATE INDEX "sprint_progress_grants_granted_by_id_idx" ON "sprint_progress_grants"("granted_by_id");
ALTER TABLE "sprint_progress_grants" ADD CONSTRAINT "sprint_progress_grants_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sprint_progress_grants" ADD CONSTRAINT "sprint_progress_grants_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sprint_progress_grants" ADD CONSTRAINT "sprint_progress_grants_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "program_pods" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "month_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mentor_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "program_pods_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "program_pods_month_id_name_key" ON "program_pods"("month_id", "name");
CREATE INDEX "program_pods_program_id_idx" ON "program_pods"("program_id");
CREATE INDEX "program_pods_organisation_id_idx" ON "program_pods"("organisation_id");
CREATE INDEX "program_pods_mentor_id_idx" ON "program_pods"("mentor_id");
CREATE INDEX "program_pods_created_by_id_idx" ON "program_pods"("created_by_id");
ALTER TABLE "program_pods" ADD CONSTRAINT "program_pods_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_pods" ADD CONSTRAINT "program_pods_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_pods" ADD CONSTRAINT "program_pods_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "program_pods" ADD CONSTRAINT "program_pods_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "program_pods" ADD CONSTRAINT "program_pods_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "program_pod_students" (
    "pod_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    CONSTRAINT "program_pod_students_pkey" PRIMARY KEY ("pod_id", "enrollment_id")
);
CREATE INDEX "program_pod_students_enrollment_id_idx" ON "program_pod_students"("enrollment_id");
ALTER TABLE "program_pod_students" ADD CONSTRAINT "program_pod_students_pod_id_fkey" FOREIGN KEY ("pod_id") REFERENCES "program_pods"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_pod_students" ADD CONSTRAINT "program_pod_students_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_sessions" ADD COLUMN "audience" "SessionAudience" NOT NULL DEFAULT 'ORGANISATION';
ALTER TABLE "program_sessions" ADD COLUMN "recording_url" TEXT;
ALTER TABLE "program_sessions" ADD COLUMN "pod_id" UUID;
CREATE INDEX "program_sessions_pod_id_idx" ON "program_sessions"("pod_id");
ALTER TABLE "program_sessions" ADD CONSTRAINT "program_sessions_pod_id_fkey" FOREIGN KEY ("pod_id") REFERENCES "program_pods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "program_session_students" (
    "session_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    CONSTRAINT "program_session_students_pkey" PRIMARY KEY ("session_id", "enrollment_id")
);
CREATE INDEX "program_session_students_enrollment_id_idx" ON "program_session_students"("enrollment_id");
ALTER TABLE "program_session_students" ADD CONSTRAINT "program_session_students_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "program_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_session_students" ADD CONSTRAINT "program_session_students_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "program_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
