ALTER TABLE "organisations" ADD COLUMN "custom" BOOLEAN NOT NULL DEFAULT false;

UPDATE "organisations"
SET "custom" = true
WHERE "program" = 'GSOC'
  AND "website_url" = "repository_url"
  AND cardinality("technologies") = 0
  AND "repository_url" ILIKE '%github.com%';
