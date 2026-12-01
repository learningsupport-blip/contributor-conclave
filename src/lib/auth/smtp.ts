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
    return { ok: false, unconfigured: true };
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
