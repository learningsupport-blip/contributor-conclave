CREATE TABLE "program_sessions" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "month_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "meeting_url" TEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "program_sessions_program_id_idx" ON "program_sessions"("program_id");
CREATE INDEX "program_sessions_month_id_starts_at_idx" ON "program_sessions"("month_id", "starts_at");
CREATE INDEX "program_sessions_created_by_id_idx" ON "program_sessions"("created_by_id");

ALTER TABLE "program_sessions" ADD CONSTRAINT "program_sessions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_sessions" ADD CONSTRAINT "program_sessions_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_sessions" ADD CONSTRAINT "program_sessions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "program_session_mentors" (
    "session_id" UUID NOT NULL,
    "mentor_id" UUID NOT NULL,

    CONSTRAINT "program_session_mentors_pkey" PRIMARY KEY ("session_id", "mentor_id")
);

CREATE INDEX "program_session_mentors_mentor_id_idx" ON "program_session_mentors"("mentor_id");

ALTER TABLE "program_session_mentors" ADD CONSTRAINT "program_session_mentors_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "program_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_session_mentors" ADD CONSTRAINT "program_session_mentors_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
