"use client";

import { startTransition, useActionState, useState, type MouseEvent } from "react";

import { registerStudentAction, sendSignupOtpAction, verifySignupOtpAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { OtpBoxes } from "@/components/auth/otp-boxes";
import { SubmitButton } from "@/components/auth/submit-button";
import { passwordMatchStatus } from "@/lib/auth/password-match";
import { SelectField } from "@/components/ui/select-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";

export function StudentRegisterForm({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(registerStudentAction, undefined);
  const [otpState, sendOtp, otpPending] = useActionState(sendSignupOtpAction, undefined);
  const [verifyState, verifyOtp, verifyPending] = useActionState(verifySignupOtpAction, undefined);
  const [associated, setAssociated] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [acceptedCode, setAcceptedCode] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const errors = state?.fieldErrors;
  if (otpState?.notice && !codeSent) {
    setCodeSent(true);
  }
  if (verifyState?.notice && submittedCode.length === 6 && acceptedCode !== submittedCode) {
    setAcceptedCode(submittedCode);
  }

  const otpVerified = acceptedCode.length === 6 && acceptedCode === otpValue;
  const passwordsMatch = passwordMatchStatus(password, confirmPassword) === "match";
  const canRegister = otpVerified && passwordsMatch;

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

  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="firstName" name="firstName" label="First Name" autoComplete="given-name" errors={errors?.firstName} />
        <Field id="lastName" name="lastName" label="Last Name" autoComplete="family-name" errors={errors?.lastName} />
      </div>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field id="email" name="email" label="Email" type="email" autoComplete="email" errors={errors?.email} />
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
      {codeSent ? (
        <OtpBoxes errors={verifyState?.fieldErrors?.otp ?? errors?.otp} onChange={setOtpValue} />
      ) : null}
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
      {!codeSent && errors?.otp ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {errors.otp[0]}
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
      {otpState?.notice ? (
        <p role="status" className="text-sm text-ink/75">
          {otpState.notice}
        </p>
      ) : null}
      {otpState?.fieldErrors?.email ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {otpState.fieldErrors.email[0]}
        </p>
      ) : null}
      {verifyState?.fieldErrors?.email ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {verifyState.fieldErrors.email[0]}
        </p>
      ) : null}
      <fieldset>
        <legend className="text-sm font-medium">Are you associated with Nxtwave&apos;s Product</legend>
        <div className="mt-3 flex flex-wrap gap-6">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="associated"
              value="yes"
              checked={associated === "yes"}
              onChange={() => setAssociated("yes")}
              required
              className={`size-4 ${focusRing}`}
            />
            Yes
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="associated"
              value="no"
              checked={associated === "no"}
              onChange={() => setAssociated("no")}
              className={`size-4 ${focusRing}`}
            />
            No
          </label>
        </div>
        {errors?.associated ? (
          <p role="alert" className="mt-2 text-sm text-amber-800 dark:text-amber-100">
            {errors.associated[0]}
          </p>
        ) : null}
      </fieldset>
      {associated === "yes" ? (
        <SelectField
          id="productId"
          name="productId"
          label="Select your associated Product"
          required
          defaultValue=""
          options={[
            { value: "", label: products.length > 0 ? "Choose a product" : "No products yet" },
            ...products.map((product) => ({ value: product.id, label: product.name })),
          ]}
          errors={errors?.productId}
        />
      ) : null}
      <PasswordField
        id="password"
        name="password"
        label="Password"
        value={password}
        onChange={setPassword}
        visible={showPassword}
        onToggle={() => setShowPassword((current) => !current)}
        errors={errors?.password}
      />
      <Field
        id="confirmPassword"
        name="confirmPassword"
        label="Confirm Password"
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        errors={errors?.confirmPassword}
      />
      {passwordsMatch ? <p className="text-sm text-moss-700 dark:text-moss-300">Passwords match.</p> : null}
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      <SubmitButton pending={pending} disabled={!canRegister}>
        Create Account
      </SubmitButton>
    </form>
  );
}

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  visible,
  onToggle,
  errors,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  errors?: string[];
}) {
  const messages = errors ?? [];
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={messages.length > 0 ? true : undefined}
          aria-describedby={messages.length > 0 ? errorId : undefined}
          className={`${controlClass} w-full pr-12`}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className={`absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 items-center justify-center ${focusRing}`}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {messages.length > 0 ? (
        <ul id={errorId} className="text-sm text-amber-800 dark:text-amber-100">
          {messages.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-4.1 4.6" />
      <path d="M6.1 6.1C3.7 7.8 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
