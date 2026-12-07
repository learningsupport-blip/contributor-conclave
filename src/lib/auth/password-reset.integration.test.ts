import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { authenticate } from "@/lib/auth/accounts";
import { hashPassword } from "@/lib/auth/password";
import { resetPassword, sendPasswordResetCode } from "@/lib/auth/password-reset";
import { signupCodeHash } from "@/lib/auth/signup-code";
import { db } from "@/lib/db";
import { TEST_SIGNUP_CODE } from "@/test/constants";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@password-reset.example";
const email = `user${domain}`;
const oldPassword = "Old-password1";
const newPassword = "New-password1";

beforeAll(async () => {
  await removeFixtures(domain, "Password reset ");
  process.env.E2E_GITHUB_FIXTURE = "1";
  await insertUser({
    role: "STUDENT",
    email,
    firstName: "Pat",
    lastName: "Reset",
    passwordHash: await hashPassword(oldPassword),
  });
});

afterAll(async () => {
  await removeFixtures(domain, "Password reset ");
  delete process.env.E2E_GITHUB_FIXTURE;
});

describe("password reset", () => {
  it("emails a code for an existing account and updates the password after OTP verification", async () => {
    const missing = await sendPasswordResetCode(`missing${domain}`);
    expect(missing).toEqual({ ok: true });

    const sent = await sendPasswordResetCode(email);
    expect(sent).toEqual({ ok: true });

    const row = await db.signupEmailCode.findFirst({
      where: { email, consumedAt: null },
      orderBy: { createdAt: "desc" },
      select: { codeHash: true },
    });
    expect(row?.codeHash).toBe(signupCodeHash(email, TEST_SIGNUP_CODE));

    const wrong = await resetPassword(email, "000000", newPassword);
    expect(wrong.ok).toBe(false);

    const reset = await resetPassword(email, TEST_SIGNUP_CODE, newPassword);
    expect(reset).toEqual({ ok: true });

    const withOld = await authenticate(email, oldPassword);
    expect(withOld.ok).toBe(false);
    const withNew = await authenticate(email, newPassword);
    expect(withNew.ok).toBe(true);
  });
});
