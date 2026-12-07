import "server-only";

import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { sendSmtpEmail } from "@/lib/auth/smtp";
import {
  SIGNUP_CODE_RESEND_MS,
  SIGNUP_CODE_TTL_MS,
  newSignupCode,
  signupCodeHash,
} from "@/lib/auth/signup-code";
import { consumeSignupCode, type SignupOtpFailure } from "@/lib/auth/signup-otp";
import { TEST_SIGNUP_CODE } from "@/test/constants";

async function activeUser(email: string) {
  return db.user.findFirst({
    where: { email, deactivatedAt: null },
    select: { id: true },
  });
}

/**
 * Emails a reset code. Replies the same whether or not an account exists,
 * so the form does not reveal which emails are registered.
 */
export async function sendPasswordResetCode(email: string): Promise<{ ok: true } | SignupOtpFailure> {
  const pepper = process.env.OTP_PEPPER?.trim() ?? "";
  if (!pepper) {
    return { ok: false, formError: "Email codes are not configured yet." };
  }

  const latest = await db.signupEmailCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < SIGNUP_CODE_RESEND_MS) {
    return { ok: false, formError: "Wait a minute before sending another code." };
  }

  const user = await activeUser(email);
  if (!user) {
    return { ok: true };
  }

  const code = process.env.E2E_GITHUB_FIXTURE === "1" ? TEST_SIGNUP_CODE : newSignupCode();
  const codeHash = signupCodeHash(email, code, pepper);
  if (!codeHash) {
    return { ok: false, formError: "Email codes are not configured yet." };
  }

  if (process.env.E2E_GITHUB_FIXTURE !== "1") {
    const sent = await sendSmtpEmail({
      to: email,
      subject: "Your Contributor Conclave password reset code",
      text: `Your password reset code is ${code}. It expires in 10 minutes. If you did not ask for this, you can ignore the email.`,
    });
    if (!sent.ok) {
      return {
        ok: false,
        formError: sent.unconfigured
          ? "Email codes are not configured yet."
          : "The code could not be sent. Try again in a minute.",
      };
    }
  }

  await db.signupEmailCode.updateMany({
    where: { email, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  await db.signupEmailCode.create({
    data: {
      email,
      codeHash,
      expiresAt: new Date(Date.now() + SIGNUP_CODE_TTL_MS),
    },
  });
  return { ok: true };
}

/** Consumes the emailed code, stores the new password hash, and signs the account out everywhere. */
export async function resetPassword(
  email: string,
  code: string,
  password: string,
): Promise<{ ok: true } | SignupOtpFailure> {
  const user = await activeUser(email);
  if (!user) {
    return { ok: false, fieldErrors: { otp: ["That code does not match."] } };
  }

  const consumed = await consumeSignupCode(email, code);
  if (!consumed.ok) {
    return consumed;
  }

  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: user.id } });
  });
  return { ok: true };
}
