"use client";

import { useActionState } from "react";

import { updateProfileAction } from "@/app/actions/profile";
import { SubmitButton } from "@/components/auth/submit-button";
import { TextField } from "@/components/ui/text-field";

export type ProfileFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  niatId?: string;
  universityName?: string;
  batch?: string;
  mobileNumber?: string;
  githubUsername?: string;
  employeeId?: string;
  showStudent: boolean;
  showMentor: boolean;
};

export function ProfileForm({ values }: { values: ProfileFormValues }) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <TextField id="profile-first-name" name="firstName" label="First name" required defaultValue={values.firstName} autoComplete="given-name" errors={state?.fieldErrors?.firstName} />
      <TextField id="profile-last-name" name="lastName" label="Last name" required defaultValue={values.lastName} autoComplete="family-name" errors={state?.fieldErrors?.lastName} />
      <TextField id="profile-email" name="email" label="Email" type="email" required defaultValue={values.email} autoComplete="email" errors={state?.fieldErrors?.email} />
      {values.showStudent ? (
        <>
          <TextField id="profile-niat" name="niatId" label="NIAT ID" defaultValue={values.niatId ?? ""} errors={state?.fieldErrors?.niatId} />
          <TextField id="profile-university" name="universityName" label="University" defaultValue={values.universityName ?? ""} errors={state?.fieldErrors?.universityName} />
          <TextField id="profile-batch" name="batch" label="Batch" defaultValue={values.batch ?? ""} errors={state?.fieldErrors?.batch} />
          <TextField id="profile-mobile" name="mobileNumber" label="Mobile number" defaultValue={values.mobileNumber ?? ""} autoComplete="tel" errors={state?.fieldErrors?.mobileNumber} />
        </>
      ) : null}
      {values.showMentor ? (
        <TextField id="profile-employee" name="employeeId" label="Employee ID" required defaultValue={values.employeeId ?? ""} errors={state?.fieldErrors?.employeeId} />
      ) : null}
      {values.showStudent || values.showMentor ? (
        <TextField id="profile-github" name="githubUsername" label="GitHub username" defaultValue={values.githubUsername ?? ""} autoComplete="off" errors={state?.fieldErrors?.githubUsername} />
      ) : null}
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      {state?.saved ? <p className="text-sm text-moss-700">Profile updated.</p> : null}
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save profile
      </SubmitButton>
    </form>
  );
}
