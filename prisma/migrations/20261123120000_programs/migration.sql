-- Five-month programs, opened for existing products, with a month and week timeline.

CREATE TABLE "programs" (
    "id" UUID NOT NULL,
    "name" CITEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "programs_name_key" ON "programs"("name");
CREATE INDEX "programs_created_by_id_idx" ON "programs"("created_by_id");

ALTER TABLE "programs" ADD CONSTRAINT "programs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "program_products" (
    "program_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,

    CONSTRAINT "program_products_pkey" PRIMARY KEY ("program_id","product_id")
);

CREATE INDEX "program_products_product_id_idx" ON "program_products"("product_id");

ALTER TABLE "program_products" ADD CONSTRAINT "program_products_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_products" ADD CONSTRAINT "program_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "program_months" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "month_number" INTEGER NOT NULL,

    CONSTRAINT "program_months_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "program_months_month_number_check" CHECK ("month_number" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "program_months_program_id_month_number_key" ON "program_months"("program_id", "month_number");

ALTER TABLE "program_months" ADD CONSTRAINT "program_months_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "program_weeks" (
    "id" UUID NOT NULL,
    "month_id" UUID NOT NULL,
    "week_number" INTEGER NOT NULL,

    CONSTRAINT "program_weeks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "program_weeks_week_number_check" CHECK ("week_number" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "program_weeks_month_id_week_number_key" ON "program_weeks"("month_id", "week_number");

ALTER TABLE "program_weeks" ADD CONSTRAINT "program_weeks_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "program_milestones" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "month_id" UUID,
    "week_id" UUID,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "program_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "program_milestones_scope_check" CHECK (
        ("month_id" IS NOT NULL AND "week_id" IS NULL) OR
        ("month_id" IS NULL AND "week_id" IS NOT NULL)
    )
);

CREATE INDEX "program_milestones_program_id_idx" ON "program_milestones"("program_id");
CREATE INDEX "program_milestones_month_id_idx" ON "program_milestones"("month_id");
CREATE INDEX "program_milestones_week_id_idx" ON "program_milestones"("week_id");

ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "program_weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "program_sprints" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "month_id" UUID,
    "week_id" UUID,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "program_sprints_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "program_sprints_scope_check" CHECK (
        ("month_id" IS NOT NULL AND "week_id" IS NULL) OR
        ("month_id" IS NULL AND "week_id" IS NOT NULL)
    )
);

CREATE INDEX "program_sprints_program_id_idx" ON "program_sprints"("program_id");
CREATE INDEX "program_sprints_month_id_idx" ON "program_sprints"("month_id");
CREATE INDEX "program_sprints_week_id_idx" ON "program_sprints"("week_id");

ALTER TABLE "program_sprints" ADD CONSTRAINT "program_sprints_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_sprints" ADD CONSTRAINT "program_sprints_month_id_fkey" FOREIGN KEY ("month_id") REFERENCES "program_months"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "program_sprints" ADD CONSTRAINT "program_sprints_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "program_weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
