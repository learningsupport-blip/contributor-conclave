"use client";

import { startTransition, useActionState, useState, type MouseEvent } from "react";

import { resetPasswordAction, sendPasswordResetOtpAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { OtpBoxes } from "@/components/auth/otp-boxes";
import { usePasswordFields } from "@/components/auth/password-fields";
import { SubmitButton } from "@/components/auth/submit-button";
import { buttonCorners, focusRing } from "@/components/ui/styles";

export function ForgotPasswordForm() {
  const [sendState, sendOtp, sendPending] = useActionState(sendPasswordResetOtpAction, undefined);
  const [resetState, resetAction, resetPending] = useActionState(resetPasswordAction, undefined);
  const [email, setEmail] = useState("");
  const [otpValue, setOtpValue] = useState("");
  const codeSent = Boolean(sendState?.notice);
  const { passwordsMatch, fields: passwordFields } = usePasswordFields({
    password: resetState?.fieldErrors?.password,
    confirmPassword: resetState?.fieldErrors?.confirmPassword,
  });

  function sendCode(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    const data = new FormData();
    data.set("email", form ? String(new FormData(form).get("email") ?? "") : "");
    startTransition(() => {
      sendOtp(data);
    });
  }

  return (
    <form action={resetAction} className="flex w-full max-w-md flex-col gap-4">
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field
            id="email"
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            errors={sendState?.fieldErrors?.email ?? resetState?.fieldErrors?.email}
          />
        </div>
        <button
          type="button"
          onClick={sendCode}
          disabled={sendPending}
          className={`inline-flex h-11 shrink-0 items-center justify-center border border-ink/40 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/40 ${buttonCorners} ${focusRing}`}
        >
          {sendPending ? "Sending…" : codeSent ? "Resend OTP" : "Send OTP"}
        </button>
      </div>
      {sendState?.notice ? (
        <p role="status" className="text-sm text-ink/75 dark:text-paper/75">
          {sendState.notice}
        </p>
      ) : null}
      {sendState?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {sendState.formError}
        </p>
      ) : null}
      {codeSent ? (
        <>
          <OtpBoxes errors={resetState?.fieldErrors?.otp} onChange={setOtpValue} />
          {passwordFields}
          {resetState?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {resetState.formError}
            </p>
          ) : null}
          <SubmitButton pending={resetPending} disabled={otpValue.length !== 6 || !passwordsMatch} pendingLabel="Resetting…">
            Reset password
          </SubmitButton>
        </>
      ) : null}
    </form>
  );
}
