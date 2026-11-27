ALTER TABLE "program_months"
ADD COLUMN "monthly_pull_requests" INTEGER NOT NULL DEFAULT 8,
ADD COLUMN "weekly_pull_requests" INTEGER NOT NULL DEFAULT 2;

ALTER TABLE "program_months"
ADD CONSTRAINT "program_months_monthly_pull_requests_check" CHECK ("monthly_pull_requests" BETWEEN 1 AND 100),
ADD CONSTRAINT "program_months_weekly_pull_requests_check" CHECK (
  "weekly_pull_requests" BETWEEN 1 AND "monthly_pull_requests"
);
