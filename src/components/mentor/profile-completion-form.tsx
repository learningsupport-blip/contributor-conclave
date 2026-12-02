"use client";

import { useActionState } from "react";

import { completeMentorProfileAction, type MentorProfileCompletionState } from "@/app/actions/mentor-profile-completion";
import { Field } from "@/components/auth/field";
import { MobileNumberField } from "@/components/auth/mobile-number-field";
import { SubmitButton } from "@/components/auth/submit-button";

export function MentorProfileCompletionForm({
  employeeId,
  githubUsername,
}: {
  employeeId: string;
  githubUsername: string;
}) {
  const [state, action, pending] = useActionState(
    completeMentorProfileAction,
    undefined as MentorProfileCompletionState | undefined,
  );
  const errors = state?.fieldErrors;

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field
        id="employeeId"
        name="employeeId"
        label="Employee ID"
        autoComplete="off"
        defaultValue={employeeId}
        errors={errors?.employeeId}
      />
      <Field
        id="githubUsername"
        name="githubUsername"
        label="GitHub Username"
        autoComplete="username"
        defaultValue={githubUsername}
        errors={errors?.githubUsername}
      />
      <MobileNumberField label="Mobile Number" errors={errors?.mobileNumber} />
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      <SubmitButton pending={pending}>Complete Profile</SubmitButton>
    </form>
  );
}
