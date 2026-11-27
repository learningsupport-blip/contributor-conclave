-- Program length comes from a start date and an end date.

ALTER TABLE "programs" ADD COLUMN "starts_on" DATE;
ALTER TABLE "programs" ADD COLUMN "ends_on" DATE;

UPDATE "programs" AS program
SET "starts_on" = make_date(first_month.calendar_year, first_month.calendar_month, first_month.start_day)
FROM (
    SELECT DISTINCT ON (program_id)
        program_id,
        calendar_year,
        calendar_month,
        start_day
    FROM "program_months"
    ORDER BY program_id, month_number ASC
) AS first_month
WHERE program.id = first_month.program_id;

UPDATE "programs" AS program
SET "ends_on" = (
    make_date(last_month.calendar_year, last_month.calendar_month, 1)
    + ((last_month.start_day - 1) * INTERVAL '1 day')
    + INTERVAL '1 month'
    - INTERVAL '1 day'
)::date
FROM (
    SELECT DISTINCT ON (program_id)
        program_id,
        calendar_year,
        calendar_month,
        start_day
    FROM "program_months"
    ORDER BY program_id, month_number DESC
) AS last_month
WHERE program.id = last_month.program_id;

UPDATE "programs"
SET
    "starts_on" = COALESCE("starts_on", CURRENT_DATE),
    "ends_on" = COALESCE("ends_on", CURRENT_DATE);

ALTER TABLE "programs" ALTER COLUMN "starts_on" SET NOT NULL;
ALTER TABLE "programs" ALTER COLUMN "ends_on" SET NOT NULL;
