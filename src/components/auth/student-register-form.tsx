"use client";

import { useActionState, useState } from "react";

import { registerStudentAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { usePasswordFields } from "@/components/auth/password-fields";
import { useSignupEmailCode } from "@/components/auth/signup-email-code";
import { SubmitButton } from "@/components/auth/submit-button";
import { SelectField } from "@/components/ui/select-field";
import { focusRing } from "@/components/ui/styles";

export function StudentRegisterForm({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(registerStudentAction, undefined);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [associated, setAssociated] = useState("");
  const errors = state?.fieldErrors;
  const emailCode = useSignupEmailCode({
    emailLabel: "Email",
    emailErrors: errors?.email,
    registrationOtpErrors: errors?.otp,
  });
  const passwords = usePasswordFields({ password: errors?.password, confirmPassword: errors?.confirmPassword });
  const canRegister = emailCode.otpVerified && passwords.passwordReady && passwords.passwordsMatch;

  return (
    <form
      action={action}
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        if (!passwords.passwordReady) {
          event.preventDefault();
          passwords.revealPasswordRules();
        }
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="firstName" name="firstName" label="First Name" autoComplete="given-name" value={firstName} onChange={setFirstName} errors={errors?.firstName} />
        <Field id="lastName" name="lastName" label="Last Name" autoComplete="family-name" value={lastName} onChange={setLastName} errors={errors?.lastName} />
      </div>
      {emailCode.fields}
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
      {passwords.fields}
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
