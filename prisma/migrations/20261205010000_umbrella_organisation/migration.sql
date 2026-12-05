ALTER TABLE "organisations" ADD COLUMN "umbrella" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "organisation_github_links" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "repository_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organisation_github_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organisation_github_links_organisation_id_repository_url_key" ON "organisation_github_links"("organisation_id", "repository_url");

CREATE INDEX "organisation_github_links_organisation_id_idx" ON "organisation_github_links"("organisation_id");

ALTER TABLE "organisation_github_links" ADD CONSTRAINT "organisation_github_links_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
