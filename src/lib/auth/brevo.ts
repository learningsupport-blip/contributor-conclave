import "server-only";

import { logError } from "@/lib/log";

type Mail = {
  to: string;
  subject: string;
  text: string;
};

export type BrevoResult = { ok: true } | { ok: false; unconfigured?: boolean };

/** Sends one transactional email through Brevo. The API key stays on the server. */
export async function sendBrevoEmail(mail: Mail, fetchImpl: typeof fetch = fetch): Promise<BrevoResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim() ?? "";
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() ?? "";
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Contributor Conclave";
  if (!apiKey || !senderEmail) {
    return { ok: false, unconfigured: true };
  }

  let response: Response;
  try {
    response = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
      }),
    });
  } catch {
    logError("brevo_send_failed", { status: 0 });
    return { ok: false };
  }

  if (!response.ok) {
    logError("brevo_send_failed", { status: response.status });
    return { ok: false };
  }
  return { ok: true };
}
