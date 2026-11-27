ALTER TABLE "program_pods" ADD COLUMN "week_number" INTEGER NOT NULL DEFAULT 1;

DROP INDEX "program_pods_month_id_name_key";

CREATE UNIQUE INDEX "program_pods_month_id_week_number_name_key" ON "program_pods"("month_id", "week_number", "name");
