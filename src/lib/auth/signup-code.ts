import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const SIGNUP_CODE_TTL_MS = 10 * 60 * 1000;
export const SIGNUP_CODE_RESEND_MS = 60 * 1000;
export const SIGNUP_CODE_ATTEMPTS = 5;

export function newSignupCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function signupCodeHash(email: string, code: string, pepper = process.env.OTP_PEPPER?.trim() ?? ""): string | null {
  if (!pepper) {
    return null;
  }
  return createHmac("sha256", pepper).update(`${email.toLowerCase()}:${code}`).digest("hex");
}

export function signupCodeMatches(email: string, code: string, hash: string, pepper = process.env.OTP_PEPPER?.trim() ?? ""): boolean {
  const next = signupCodeHash(email, code, pepper);
  if (!next || next.length !== hash.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(next), Buffer.from(hash));
}

export function signupCodeStatus(input: {
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
  now: Date;
}): "ok" | "expired" | "used" | "locked" {
  if (input.consumedAt) {
    return "used";
  }
  if (input.attempts >= SIGNUP_CODE_ATTEMPTS) {
    return "locked";
  }
  if (input.expiresAt.getTime() <= input.now.getTime()) {
    return "expired";
  }
  return "ok";
}
