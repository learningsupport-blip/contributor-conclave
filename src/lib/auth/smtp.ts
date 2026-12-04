import "server-only";

import nodemailer from "nodemailer";

import { logError } from "@/lib/log";

type Mail = {
  to: string;
  subject: string;
  text: string;
};

export type SmtpResult = { ok: true } | { ok: false; unconfigured?: boolean };

export type SmtpTransportConfig = {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
};

export type SmtpMessage = {
  from: string;
  to: string;
  subject: string;
  text: string;
};

export type SmtpSender = (
  config: SmtpTransportConfig,
  message: SmtpMessage,
) => Promise<void>;

async function defaultSend(config: SmtpTransportConfig, message: SmtpMessage): Promise<void> {
  const transporter = nodemailer.createTransport({
    ...config,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  await transporter.sendMail(message);
}

/** Sends one transactional email via SMTP (Brevo SMTP relay). Credentials stay on the server. */
export async function sendSmtpEmail(
  mail: Mail,
  sendImpl: SmtpSender = defaultSend,
): Promise<SmtpResult> {
  const host = process.env.SMTP_HOST?.trim() || "smtp-relay.brevo.com";
  const rawPort = process.env.SMTP_PORT?.trim() || "587";
  const port = Number.parseInt(rawPort, 10);
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS?.trim() ?? "";
  const fromEmail = process.env.SMTP_FROM_EMAIL?.trim() ?? "";
  const fromName = process.env.SMTP_FROM_NAME?.trim() || "Contributor Conclave";

  if (!user || !pass || !fromEmail || !Number.isInteger(port) || port <= 0) {
    return sendBrevoApiEmail(mail);
  }

  const config: SmtpTransportConfig = {
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  };

  const message: SmtpMessage = {
    from: `"${fromName.replace(/["\r\n]/g, "")}" <${fromEmail}>`,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
  };

  try {
    await sendImpl(config, message);
    return { ok: true };
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : "";
    const responseCode =
      error &&
      typeof error === "object" &&
      "responseCode" in error &&
      typeof error.responseCode === "number"
        ? error.responseCode
        : 0;
    logError("smtp_send_failed", { code, responseCode });
    return { ok: false };
  }
}

/** Local setups may still have a Brevo API key. Production uses the SMTP relay. */
async function sendBrevoApiEmail(mail: Mail): Promise<SmtpResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim() ?? "";
  const fromEmail = process.env.BREVO_SENDER_EMAIL?.trim() || process.env.SMTP_FROM_EMAIL?.trim() || "";
  const fromName = process.env.BREVO_SENDER_NAME?.trim() || process.env.SMTP_FROM_NAME?.trim() || "Contributor Conclave";
  if (!apiKey || !fromEmail) {
    return { ok: false, unconfigured: true };
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { email: fromEmail, name: fromName.replace(/[\r\n]/g, "") },
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
      }),
    });
    if (!response.ok) {
      logError("brevo_send_failed", { status: response.status });
      return { ok: false };
    }
    return { ok: true };
  } catch (error) {
    logError("brevo_send_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false };
  }
}
