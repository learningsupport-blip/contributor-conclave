"use client";

import { startTransition, useActionState, useState, type MouseEvent, type ReactNode } from "react";

import { sendSignupOtpAction, verifySignupOtpAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { OtpBoxes } from "@/components/auth/otp-boxes";
import { buttonCorners, focusRing } from "@/components/ui/styles";

export function useSignupEmailCode({
  emailLabel,
  emailErrors,
  registrationOtpErrors,
}: {
  emailLabel: string;
  emailErrors?: string[];
  registrationOtpErrors?: string[];
}): { otpVerified: boolean; fields: ReactNode } {
  const [otpState, sendOtp, otpPending] = useActionState(sendSignupOtpAction, undefined);
  const [verifyState, verifyOtp, verifyPending] = useActionState(verifySignupOtpAction, undefined);
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [acceptedCode, setAcceptedCode] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");

  if (otpState?.notice && !codeSent) {
    setCodeSent(true);
  }
  if (verifyState?.notice && submittedCode.length === 6 && acceptedCode !== submittedCode) {
    setAcceptedCode(submittedCode);
  }

  const otpVerified = acceptedCode.length === 6 && acceptedCode === otpValue;

  function formEmail(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    return form ? String(new FormData(form).get("email") ?? "") : "";
  }

  function sendCode(event: MouseEvent<HTMLButtonElement>) {
    setAcceptedCode("");
    setSubmittedCode("");
    const data = new FormData();
    data.set("email", formEmail(event));
    startTransition(() => {
      sendOtp(data);
    });
  }

  function verifyCode(event: MouseEvent<HTMLButtonElement>) {
    setSubmittedCode(otpValue);
    const data = new FormData();
    data.set("email", formEmail(event));
    data.set("otp", otpValue);
    startTransition(() => {
      verifyOtp(data);
    });
  }

  const fields = (
    <>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field
            id="email"
            name="email"
            label={emailLabel}
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            errors={otpState?.fieldErrors?.email ?? emailErrors}
          />
        </div>
        <button
          type="button"
          onClick={sendCode}
          disabled={otpPending}
          className={`inline-flex h-11 shrink-0 items-center justify-center border border-ink/40 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/40 ${buttonCorners} ${focusRing}`}
        >
          {otpPending ? "Sending…" : codeSent ? "Sent OTP" : "Send OTP"}
        </button>
      </div>
      {codeSent ? <OtpBoxes errors={verifyState?.fieldErrors?.otp ?? registrationOtpErrors} onChange={setOtpValue} /> : null}
      {codeSent ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={verifyCode}
            disabled={verifyPending || otpValue.length !== 6 || otpVerified}
            className={
              otpVerified
                ? `inline-flex h-11 items-center justify-center bg-moss-700 px-4 text-sm font-medium text-paper disabled:opacity-100 ${buttonCorners} ${focusRing}`
                : `inline-flex h-11 items-center justify-center border border-ink/40 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/40 ${buttonCorners} ${focusRing}`
            }
          >
            {verifyPending ? "Verifying…" : otpVerified ? "Verified" : "Verify"}
          </button>
          {otpVerified ? <p className="text-sm text-moss-700 dark:text-moss-300">OTP verified.</p> : null}
        </div>
      ) : null}
      {!codeSent && registrationOtpErrors ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {registrationOtpErrors[0]}
        </p>
      ) : null}
      {otpState?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {otpState.formError}
        </p>
      ) : null}
      {verifyState?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {verifyState.formError}
        </p>
      ) : null}
      {otpState?.notice ? <p role="status" className="text-sm text-ink/75">{otpState.notice}</p> : null}
      {verifyState?.fieldErrors?.email ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {verifyState.fieldErrors.email[0]}
        </p>
      ) : null}
    </>
  );

  return { otpVerified, fields };
}
