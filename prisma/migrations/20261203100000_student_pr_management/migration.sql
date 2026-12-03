ALTER TABLE "pr_submissions" ALTER COLUMN "tech_stack_id" DROP NOT NULL;

ALTER TABLE "pr_submissions" ADD COLUMN "clarity_score" INTEGER;
ALTER TABLE "pr_submissions" ADD COLUMN "scope_score" INTEGER;
ALTER TABLE "pr_submissions" ADD COLUMN "evidence_score" INTEGER;
ALTER TABLE "pr_submissions" ADD COLUMN "outcome_score" INTEGER;
ALTER TABLE "pr_submissions" ADD COLUMN "score_note" TEXT;
ALTER TABLE "pr_submissions" ADD COLUMN "scored_by_id" UUID;
ALTER TABLE "pr_submissions" ADD COLUMN "scored_at" TIMESTAMP(3);

ALTER TABLE "prep_submissions" ADD COLUMN "clarity_score" INTEGER;
ALTER TABLE "prep_submissions" ADD COLUMN "scope_score" INTEGER;
ALTER TABLE "prep_submissions" ADD COLUMN "evidence_score" INTEGER;
ALTER TABLE "prep_submissions" ADD COLUMN "outcome_score" INTEGER;
ALTER TABLE "prep_submissions" ADD COLUMN "score_note" TEXT;
ALTER TABLE "prep_submissions" ADD COLUMN "scored_by_id" UUID;
ALTER TABLE "prep_submissions" ADD COLUMN "scored_at" TIMESTAMP(3);

ALTER TABLE "pr_submissions" ADD CONSTRAINT "pr_submissions_scored_by_id_fkey" FOREIGN KEY ("scored_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prep_submissions" ADD CONSTRAINT "prep_submissions_scored_by_id_fkey" FOREIGN KEY ("scored_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "pr_submissions_scored_by_id_idx" ON "pr_submissions"("scored_by_id");
CREATE INDEX "prep_submissions_scored_by_id_idx" ON "prep_submissions"("scored_by_id");
