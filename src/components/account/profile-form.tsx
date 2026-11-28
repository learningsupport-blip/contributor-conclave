"use client";

import { useActionState, useRef, useState } from "react";

import { updateProfileAction, type ProfileFormState } from "@/app/actions/profile";
import { SubmitButton } from "@/components/auth/submit-button";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { TextField } from "@/components/ui/text-field";
import { profileDraft, profileDraftChanged, profileDraftKeys, type ProfileDraft } from "@/lib/account/profile-draft";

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
    <ProfileEditor key={JSON.stringify(profileDraft(values))} values={values} state={state} action={action} pending={pending} />
  );
}

function ProfileEditor({
  values,
  state,
  action,
  pending,
}: {
  values: ProfileFormValues;
  state: ProfileFormState | undefined;
  action: (payload: FormData) => void;
  pending: boolean;
}) {
  const firstNameRef = useRef<HTMLInputElement>(null);
  const baseline = profileDraft(values);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft>(baseline);
  const dirty = profileDraftChanged(baseline, draft, profileDraftKeys(values));

  function update(key: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function startEditing() {
    setEditing(true);
    queueMicrotask(() => firstNameRef.current?.focus());
  }

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <TextField
        id="profile-first-name"
        name="firstName"
        label="First name"
        required
        value={draft.firstName}
        onChange={(value) => update("firstName", value)}
        readOnly={!editing}
        inputRef={firstNameRef}
        autoComplete="given-name"
        errors={state?.fieldErrors?.firstName}
      />
      <TextField
        id="profile-last-name"
        name="lastName"
        label="Last name"
        required
        value={draft.lastName}
        onChange={(value) => update("lastName", value)}
        readOnly={!editing}
        autoComplete="family-name"
        errors={state?.fieldErrors?.lastName}
      />
      <TextField
        id="profile-email"
        name="email"
        label="Email"
        type="email"
        required
        value={draft.email}
        onChange={(value) => update("email", value)}
        readOnly={!editing}
        autoComplete="email"
        errors={state?.fieldErrors?.email}
      />
      {values.showStudent ? (
        <>
          <TextField id="profile-niat" name="niatId" label="NIAT ID" value={draft.niatId} onChange={(value) => update("niatId", value)} readOnly={!editing} errors={state?.fieldErrors?.niatId} />
          <TextField id="profile-university" name="universityName" label="University" value={draft.universityName} onChange={(value) => update("universityName", value)} readOnly={!editing} errors={state?.fieldErrors?.universityName} />
          <TextField id="profile-batch" name="batch" label="Batch" value={draft.batch} onChange={(value) => update("batch", value)} readOnly={!editing} errors={state?.fieldErrors?.batch} />
          <TextField id="profile-mobile" name="mobileNumber" label="Mobile number" value={draft.mobileNumber} onChange={(value) => update("mobileNumber", value)} readOnly={!editing} autoComplete="tel" errors={state?.fieldErrors?.mobileNumber} />
        </>
      ) : null}
      {values.showMentor ? (
        <TextField id="profile-employee" name="employeeId" label="Employee ID" required value={draft.employeeId} onChange={(value) => update("employeeId", value)} readOnly={!editing} errors={state?.fieldErrors?.employeeId} />
      ) : null}
      {values.showStudent || values.showMentor ? (
        <TextField id="profile-github" name="githubUsername" label="GitHub username" value={draft.githubUsername} onChange={(value) => update("githubUsername", value)} readOnly={!editing} autoComplete="off" errors={state?.fieldErrors?.githubUsername} />
      ) : null}
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      {state?.saved ? <p className="text-sm text-moss-700">Profile updated.</p> : null}
      {editing && dirty ? (
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save profile
        </SubmitButton>
      ) : null}
      {editing ? null : (
        <button
          type="button"
          onClick={startEditing}
          className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          Edit profile
        </button>
      )}
    </form>
  );
}
