import "server-only";

import { db } from "@/lib/db";
import { sendSmtpEmail } from "@/lib/auth/smtp";
import {
  SIGNUP_CODE_RESEND_MS,
  SIGNUP_CODE_TTL_MS,
  newSignupCode,
  signupCodeHash,
  signupCodeMatches,
  signupCodeStatus,
} from "@/lib/auth/signup-code";
import { TEST_SIGNUP_CODE } from "@/test/constants";

export type SignupOtpFailure = {
  ok: false;
  fieldErrors?: Record<string, string[]>;
  formError?: string;
};

export async function sendSignupCode(email: string): Promise<{ ok: true } | SignupOtpFailure> {
  const pepper = process.env.OTP_PEPPER?.trim() ?? "";
  if (!pepper) {
    return { ok: false, formError: "Email codes are not configured yet." };
  }

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { ok: false, fieldErrors: { email: ["An account with this email already exists."] } };
  }

  const latest = await db.signupEmailCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < SIGNUP_CODE_RESEND_MS) {
    return { ok: false, formError: "Wait a minute before sending another code." };
  }

  const code = process.env.E2E_GITHUB_FIXTURE === "1" ? TEST_SIGNUP_CODE : newSignupCode();
  const codeHash = signupCodeHash(email, code, pepper);
  if (!codeHash) {
    return { ok: false, formError: "Email codes are not configured yet." };
  }

  if (process.env.E2E_GITHUB_FIXTURE !== "1") {
    const sent = await sendSmtpEmail({
      to: email,
      subject: "Your Contributor Conclave sign-up code",
      text: `Your sign-up code is ${code}. It expires in 10 minutes. If you did not ask for this, you can ignore the email.`,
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

export async function verifySignupCode(email: string, code: string): Promise<{ ok: true } | SignupOtpFailure> {
  const checked = await matchSignupCode(email, code);
  if (!checked.ok) {
    return checked;
  }
  return { ok: true };
}

export async function consumeSignupCode(email: string, code: string): Promise<{ ok: true } | SignupOtpFailure> {
  const checked = await matchSignupCode(email, code);
  if (!checked.ok) {
    return checked;
  }

  const consumed = await db.signupEmailCode.updateMany({
    where: { id: checked.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count !== 1) {
    return { ok: false, fieldErrors: { otp: ["That code has already been used."] } };
  }
  return { ok: true };
}

async function matchSignupCode(
  email: string,
  code: string,
): Promise<{ ok: true; id: string } | SignupOtpFailure> {
  const pepper = process.env.OTP_PEPPER?.trim() ?? "";
  if (!pepper) {
    return { ok: false, formError: "Email codes are not configured yet." };
  }

  const row = await db.signupEmailCode.findFirst({
    where: { email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row) {
    return { ok: false, fieldErrors: { otp: ["Enter the code sent to your email."] } };
  }

  const status = signupCodeStatus({
    expiresAt: row.expiresAt,
    attempts: row.attempts,
    consumedAt: row.consumedAt,
    now: new Date(),
  });
  if (status === "expired") {
    return { ok: false, fieldErrors: { otp: ["That code has expired. Send a new one."] } };
  }
  if (status === "locked") {
    return { ok: false, fieldErrors: { otp: ["Too many attempts. Send a new code."] } };
  }
  if (!signupCodeMatches(email, code, row.codeHash, pepper)) {
    await db.signupEmailCode.update({
      where: { id: row.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, fieldErrors: { otp: ["That code does not match."] } };
  }

  return { ok: true, id: row.id };
}
