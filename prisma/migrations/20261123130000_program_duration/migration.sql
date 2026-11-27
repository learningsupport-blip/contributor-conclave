-- Program length is chosen per program. Each month is a sprint with a calendar month and start day.

ALTER TABLE "program_months" DROP CONSTRAINT "program_months_month_number_check";
ALTER TABLE "program_months" ADD CONSTRAINT "program_months_month_number_check" CHECK ("month_number" BETWEEN 1 AND 12);

ALTER TABLE "program_months" ADD COLUMN "sprint_name" TEXT;
ALTER TABLE "program_months" ADD COLUMN "calendar_year" INTEGER;
ALTER TABLE "program_months" ADD COLUMN "calendar_month" INTEGER;
ALTER TABLE "program_months" ADD COLUMN "start_day" INTEGER;

UPDATE "program_months" AS month
SET
    "sprint_name" = 'Sprint ' || month."month_number",
    "calendar_year" = EXTRACT(YEAR FROM (program."created_at" + ((month."month_number" - 1) || ' months')::interval))::int,
    "calendar_month" = EXTRACT(MONTH FROM (program."created_at" + ((month."month_number" - 1) || ' months')::interval))::int,
    "start_day" = 1
FROM "programs" AS program
WHERE program."id" = month."program_id";

ALTER TABLE "program_months" ALTER COLUMN "sprint_name" SET NOT NULL;
ALTER TABLE "program_months" ALTER COLUMN "calendar_year" SET NOT NULL;
ALTER TABLE "program_months" ALTER COLUMN "calendar_month" SET NOT NULL;
ALTER TABLE "program_months" ALTER COLUMN "start_day" SET NOT NULL;

ALTER TABLE "program_months" ADD CONSTRAINT "program_months_calendar_month_check" CHECK ("calendar_month" BETWEEN 1 AND 12);
ALTER TABLE "program_months" ADD CONSTRAINT "program_months_start_day_check" CHECK ("start_day" BETWEEN 1 AND 31);
ALTER TABLE "program_months" ADD CONSTRAINT "program_months_calendar_year_check" CHECK ("calendar_year" BETWEEN 2020 AND 2100);
