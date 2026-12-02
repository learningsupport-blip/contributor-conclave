"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import { registerMentorAction } from "@/app/actions/auth";
import { Field } from "@/components/auth/field";
import { usePasswordFields } from "@/components/auth/password-fields";
import { useSignupEmailCode } from "@/components/auth/signup-email-code";
import { SubmitButton } from "@/components/auth/submit-button";
import { ButtonLink } from "@/components/ui/button-link";
import { focusRing } from "@/components/ui/styles";

const steps = [
  { title: "Account created", text: "Your mentor account is saved." },
  { title: "Profile verification", text: "A super admin reviews the profile before it can be used." },
  { title: "Sign in", text: "After verification, log in with the email and password you chose." },
];

function CreatedAccount() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-2xl flex-col gap-8 border border-moss-700/30 bg-paper px-6 py-10 dark:border-moss-300/30 dark:bg-ink sm:px-10 sm:py-14"
    >
      <div className="flex size-14 items-center justify-center border border-moss-700/40 bg-moss-100 text-moss-800 dark:border-moss-300/30 dark:bg-moss-900/70 dark:text-moss-200">
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
          <path
            d="M5 12.5 9.2 17 19 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="square"
          />
        </svg>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-moss-800 uppercase dark:text-moss-200">Registration complete</p>
        <h1 ref={headingRef} tabIndex={-1} className={`text-3xl font-semibold tracking-tight sm:text-4xl ${focusRing}`}>
          Account created
        </h1>
        <p className="max-w-xl text-lg text-ink/80 dark:text-paper/80">
          Your mentor account is created. Once your profile is verified, you can log in to the system.
        </p>
      </div>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="border border-ink/10 px-4 py-4 dark:border-paper/15">
            <p className="text-sm font-medium text-moss-800 dark:text-moss-200">{index + 1}</p>
            <p className="mt-2 font-medium">{step.title}</p>
            <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{step.text}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/login">Log in</ButtonLink>
        <Link className={`inline-flex h-10 items-center text-sm underline underline-offset-4 ${focusRing}`} href="/">
          Back to home
        </Link>
      </div>
    </section>
  );
}

export function MentorRegisterForm() {
  const [state, action, pending] = useActionState(registerMentorAction, undefined);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const errors = state?.fieldErrors;
  const emailCode = useSignupEmailCode({
    emailLabel: "NxtWave email",
    emailErrors: errors?.email,
    registrationOtpErrors: errors?.otp,
  });
  const passwords = usePasswordFields({ password: errors?.password, confirmPassword: errors?.confirmPassword });
  const canRegister = emailCode.otpVerified && passwords.passwordReady && passwords.passwordsMatch;

  if (state?.notice) {
    return <CreatedAccount />;
  }

  return (
    <div className="grid w-full items-start gap-10 lg:grid-cols-2">
      <section className="flex max-w-md flex-col gap-5 lg:sticky lg:top-24">
        <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
          Mentor registration
        </h1>
        <p className="text-ink/75 dark:text-paper/75">
          Review student pull requests with the conversation kept next to the diff. A super admin approves the account
          before you can sign in.
        </p>
        <ul className="flex flex-col gap-3 text-sm text-ink/80 dark:text-paper/80">
          <li className="border-l-2 border-moss-500 px-3 py-1">Confirm your NxtWave email with a code.</li>
          <li className="border-l-2 border-moss-500 px-3 py-1">Choose a password and confirm it before creating the account.</li>
          <li className="border-l-2 border-moss-500 px-3 py-1">After approval, sign in and finish your employee ID, GitHub username, and mobile number.</li>
        </ul>
        <p className="text-sm">
          <Link className={`underline underline-offset-4 ${focusRing}`} href="/register/student">
            Register as a student
          </Link>{" "}
          or{" "}
          <Link className={`underline underline-offset-4 ${focusRing}`} href="/login">
            log in
          </Link>
          .
        </p>
      </section>
      <section className="w-full border border-ink/15 bg-paper p-6 dark:border-paper/15 dark:bg-ink sm:p-8">
        <h2 className="mb-6 text-lg font-semibold">Account details</h2>
        <form
          action={action}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            if (!passwords.passwordReady) {
              event.preventDefault();
              passwords.revealPasswordRules();
            }
          }}
        >
          <Field
            id="firstName"
            name="firstName"
            label="First name"
            autoComplete="given-name"
            value={firstName}
            onChange={setFirstName}
            errors={errors?.firstName}
          />
          <Field
            id="lastName"
            name="lastName"
            label="Last name"
            autoComplete="family-name"
            value={lastName}
            onChange={setLastName}
            errors={errors?.lastName}
          />
          <div className="flex flex-col gap-4 sm:col-span-2">{emailCode.fields}</div>
          <div className="flex flex-col gap-4 sm:col-span-2">{passwords.fields}</div>
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="sm:col-span-2">
            <SubmitButton pending={pending} disabled={!canRegister}>
              Create mentor account
            </SubmitButton>
          </div>
        </form>
      </section>
    </div>
  );
}
