import { afterEach, describe, expect, it } from "vitest";

import { sendBrevoEmail } from "@/lib/auth/brevo";
import {
  SIGNUP_CODE_ATTEMPTS,
  newSignupCode,
  signupCodeHash,
  signupCodeMatches,
  signupCodeStatus,
} from "@/lib/auth/signup-code";

const original = {
  key: process.env.BREVO_API_KEY,
  sender: process.env.BREVO_SENDER_EMAIL,
  name: process.env.BREVO_SENDER_NAME,
};

afterEach(() => {
  process.env.BREVO_API_KEY = original.key;
  process.env.BREVO_SENDER_EMAIL = original.sender;
  process.env.BREVO_SENDER_NAME = original.name;
});

describe("signup codes", () => {
  it("hashes a six-digit code without storing the code itself", () => {
    const code = newSignupCode();
    expect(code).toMatch(/^\d{6}$/);
    const hash = signupCodeHash("student@example.com", code, "pepper");
    expect(hash).toBeTruthy();
    expect(hash).not.toContain(code);
    expect(signupCodeMatches("Student@Example.com", code, hash ?? "", "pepper")).toBe(true);
    expect(signupCodeMatches("student@example.com", "000000", hash ?? "", "pepper")).toBe(false);
    expect(signupCodeHash("student@example.com", code, "")).toBeNull();
  });

  it("rejects an expired, used, or over-attempted code", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    expect(signupCodeStatus({
      expiresAt: new Date("2026-12-01T12:10:00.000Z"),
      attempts: 0,
      consumedAt: null,
      now,
    })).toBe("ok");
    expect(signupCodeStatus({
      expiresAt: now,
      attempts: 0,
      consumedAt: null,
      now,
    })).toBe("expired");
    expect(signupCodeStatus({
      expiresAt: new Date("2026-12-01T12:10:00.000Z"),
      attempts: 0,
      consumedAt: now,
      now,
    })).toBe("used");
    expect(signupCodeStatus({
      expiresAt: new Date("2026-12-01T12:10:00.000Z"),
      attempts: SIGNUP_CODE_ATTEMPTS,
      consumedAt: null,
      now,
    })).toBe("locked");
  });
});

describe("Brevo mail", () => {
  it("posts the code to Brevo with the server API key", async () => {
    process.env.BREVO_API_KEY = "test-key";
    process.env.BREVO_SENDER_EMAIL = "noreply@example.com";
    process.env.BREVO_SENDER_NAME = "Contributor Conclave";
    let captured: { url: string; init: RequestInit } | undefined;
    const result = await sendBrevoEmail(
      { to: "student@example.com", subject: "Code", text: "Your sign-up code is 123456." },
      async (url, init) => {
        captured = { url: String(url), init: init ?? {} };
        return new Response("{}", { status: 201 });
      },
    );
    expect(result).toEqual({ ok: true });
    expect(captured?.url).toBe("https://api.brevo.com/v3/smtp/email");
    const headers = new Headers(captured?.init.headers);
    expect(headers.get("api-key")).toBe("test-key");
    const body = JSON.parse(String(captured?.init.body)) as { textContent: string; sender: { email: string } };
    expect(body.textContent).toContain("123456");
    expect(body.sender.email).toBe("noreply@example.com");
  });

  it("does not call Brevo when the key or sender is missing", async () => {
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SENDER_EMAIL;
    let called = false;
    const result = await sendBrevoEmail(
      { to: "student@example.com", subject: "Code", text: "123456" },
      async () => {
        called = true;
        return new Response("{}", { status: 201 });
      },
    );
    expect(result).toEqual({ ok: false, unconfigured: true });
    expect(called).toBe(false);
  });
});
