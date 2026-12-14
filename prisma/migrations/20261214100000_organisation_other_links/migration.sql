CREATE TABLE "organisation_other_links" (
    "id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "repository_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organisation_other_links_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "organisation_other_links_organisation_id_idx" ON "organisation_other_links"("organisation_id");

CREATE UNIQUE INDEX "organisation_other_links_organisation_id_repository_url_key" ON "organisation_other_links"("organisation_id", "repository_url");

ALTER TABLE "organisation_other_links" ADD CONSTRAINT "organisation_other_links_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
