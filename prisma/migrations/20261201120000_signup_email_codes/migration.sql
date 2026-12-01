CREATE TABLE "signup_email_codes" (
    "id" UUID NOT NULL,
    "email" CITEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signup_email_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "signup_email_codes_email_created_at_idx" ON "signup_email_codes"("email", "created_at");
