import { afterEach, describe, expect, it } from "vitest";

import {
  sendSmtpEmail,
  type SmtpMessage,
  type SmtpTransportConfig,
} from "@/lib/auth/smtp";
import {
  SIGNUP_CODE_ATTEMPTS,
  newSignupCode,
  signupCodeHash,
  signupCodeMatches,
  signupCodeStatus,
} from "@/lib/auth/signup-code";

const original = {
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  user: process.env.SMTP_USER,
  pass: process.env.SMTP_PASS,
  fromEmail: process.env.SMTP_FROM_EMAIL,
  fromName: process.env.SMTP_FROM_NAME,
  brevoKey: process.env.BREVO_API_KEY,
  brevoSender: process.env.BREVO_SENDER_EMAIL,
  brevoName: process.env.BREVO_SENDER_NAME,
};

afterEach(() => {
  for (const [key, value] of [
    ["SMTP_HOST", original.host],
    ["SMTP_PORT", original.port],
    ["SMTP_USER", original.user],
    ["SMTP_PASS", original.pass],
    ["SMTP_FROM_EMAIL", original.fromEmail],
    ["SMTP_FROM_NAME", original.fromName],
    ["BREVO_API_KEY", original.brevoKey],
    ["BREVO_SENDER_EMAIL", original.brevoSender],
    ["BREVO_SENDER_NAME", original.brevoName],
  ] as const) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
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

describe("SMTP mail", () => {
  it("sends the code through the configured SMTP server", async () => {
    process.env.SMTP_HOST = "smtp-relay.brevo.com";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "login@smtp-brevo.com";
    process.env.SMTP_PASS = "test-smtp-key";
    process.env.SMTP_FROM_EMAIL = "noreply@contributors-conclave.app";
    process.env.SMTP_FROM_NAME = "Contributor Conclave";

    let captured: { config: SmtpTransportConfig; message: SmtpMessage } | undefined;
    const result = await sendSmtpEmail(
      { to: "student@example.com", subject: "Code", text: "Your sign-up code is 123456." },
      async (config, message) => {
        captured = { config, message };
      },
    );

    expect(result).toEqual({ ok: true });
    expect(captured?.config).toEqual({
      host: "smtp-relay.brevo.com",
      port: 587,
      secure: false,
      auth: { user: "login@smtp-brevo.com", pass: "test-smtp-key" },
    });
    expect(captured?.message.from).toBe('"Contributor Conclave" <noreply@contributors-conclave.app>');
    expect(captured?.message.to).toBe("student@example.com");
    expect(captured?.message.text).toContain("123456");
  });

  it("does not send when SMTP credentials or sender are missing", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.SMTP_FROM_EMAIL;
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SENDER_EMAIL;
    let called = false;
    const result = await sendSmtpEmail(
      { to: "student@example.com", subject: "Code", text: "123456" },
      async () => {
        called = true;
      },
    );
    expect(result).toEqual({ ok: false, unconfigured: true });
    expect(called).toBe(false);
  });

  it("sends through the Brevo API when SMTP credentials are not set", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.SMTP_FROM_EMAIL;
    process.env.BREVO_API_KEY = "test-key";
    process.env.BREVO_SENDER_EMAIL = "noreply@contributors-conclave.app";
    process.env.BREVO_SENDER_NAME = "Contributor Conclave";
    const calls: { url: string; key: string; body: { sender?: { email?: string }; textContent?: string } }[] = [];
    const previous = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      calls.push({
        url: String(input),
        key: new Headers(init?.headers).get("api-key") ?? "",
        body: JSON.parse(String(init?.body)) as { sender?: { email?: string }; textContent?: string },
      });
      return new Response("{}", { status: 201 });
    };
    try {
      const result = await sendSmtpEmail({
        to: "student@example.com",
        subject: "Code",
        text: "Your sign-up code is 123456.",
      });
      expect(result).toEqual({ ok: true });
      expect(calls[0]?.url).toBe("https://api.brevo.com/v3/smtp/email");
      expect(calls[0]?.key).toBe("test-key");
      expect(calls[0]?.body.sender?.email).toBe("noreply@contributors-conclave.app");
      expect(calls[0]?.body.textContent).toContain("123456");
    } finally {
      globalThis.fetch = previous;
    }
  });

  it("returns ok: false when the SMTP relay rejects the message", async () => {
    process.env.SMTP_USER = "login@smtp-brevo.com";
    process.env.SMTP_PASS = "test-smtp-key";
    process.env.SMTP_FROM_EMAIL = "noreply@contributors-conclave.app";
    const result = await sendSmtpEmail(
      { to: "student@example.com", subject: "Code", text: "123456" },
      async () => {
        const error = Object.assign(new Error("Auth failed"), { code: "EAUTH", responseCode: 535 });
        throw error;
      },
    );
    expect(result).toEqual({ ok: false });
  });
});
