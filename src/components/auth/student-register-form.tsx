"use client";

import { startTransition, useActionState, useState, type MouseEvent } from "react";

import { registerStudentAction, sendSignupOtpAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { OtpBoxes } from "@/components/auth/otp-boxes";
import { SubmitButton } from "@/components/auth/submit-button";
import { SelectField } from "@/components/ui/select-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";

export function StudentRegisterForm({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(registerStudentAction, undefined);
  const [otpState, sendOtp, otpPending] = useActionState(sendSignupOtpAction, undefined);
  const [associated, setAssociated] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const errors = state?.fieldErrors;
  if (otpState?.notice && !codeSent) {
    setCodeSent(true);
  }

  function sendCode(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    const data = new FormData();
    data.set("email", form ? String(new FormData(form).get("email") ?? "") : "");
    startTransition(() => {
      sendOtp(data);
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
      {codeSent ? <OtpBoxes errors={errors?.otp} /> : null}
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
      <Field id="password" name="password" label="Password" type="password" autoComplete="new-password" errors={errors?.password} />
      <Field
        id="confirmPassword"
        name="confirmPassword"
        label="Confirm Password"
        type="password"
        autoComplete="new-password"
        errors={errors?.confirmPassword}
      />
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      <SubmitButton pending={pending}>Create Account</SubmitButton>
    </form>
  );
}
