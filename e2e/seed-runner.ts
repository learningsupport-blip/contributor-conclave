import { db } from "../src/lib/db";
import { signupCodeHash } from "../src/lib/auth/signup-code";
import { TEST_SIGNUP_CODE } from "../src/test/constants";
import { prepareTestDatabase } from "../src/test/prepare-database";
import { seedE2E } from "../src/test/seed";

const registeredStudentEmail = "registered-student@e2e.test";

async function main() {
  prepareTestDatabase();
  await seedE2E();
  const codeHash = signupCodeHash(registeredStudentEmail, TEST_SIGNUP_CODE);
  if (!codeHash) {
    throw new Error("OTP_PEPPER is not set for the end-to-end tests.");
  }
  await db.signupEmailCode.deleteMany({ where: { email: registeredStudentEmail } });
  await db.signupEmailCode.create({
    data: {
      email: registeredStudentEmail,
      codeHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  await db.$disconnect();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "End-to-end seed failed.";
  console.error(message);
  process.exit(1);
});
