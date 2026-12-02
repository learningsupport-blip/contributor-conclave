"use client";

import { useActionState, useRef, useState } from "react";

import { updateProfileAction, type ProfileFormState } from "@/app/actions/profile";
import { SubmitButton } from "@/components/auth/submit-button";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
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

function nationalDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length > 10) {
    return digits.slice(2, 12);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

function IndiaMobileField({
  value,
  readOnly,
  onChange,
  errors,
}: {
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
  errors?: string[];
}) {
  const messages = errors ?? [];
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="profile-mobile" className="text-sm font-medium">
        Mobile number
      </label>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 items-center border border-ink/15 px-3 text-sm dark:border-paper/20" aria-hidden="true">
          +91
        </span>
        <input
          id="profile-mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          readOnly={readOnly}
          value={nationalDigits(value)}
          aria-invalid={messages.length > 0 ? true : undefined}
          aria-describedby={messages.length > 0 ? "profile-mobile-error" : undefined}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 10);
            onChange(digits ? `+91${digits}` : "");
          }}
          className={`min-w-0 flex-1 ${controlClass}`}
        />
      </div>
      <input type="hidden" name="mobileNumber" value={value} />
      {messages.length > 0 ? (
        <ul id="profile-mobile-error" className="text-sm text-amber-800 dark:text-amber-100">
          {messages.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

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
        </>
      ) : null}
      {values.showStudent || values.showMentor ? (
        <IndiaMobileField
          value={draft.mobileNumber}
          readOnly={!editing}
          onChange={(value) => update("mobileNumber", value)}
          errors={state?.fieldErrors?.mobileNumber}
        />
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
