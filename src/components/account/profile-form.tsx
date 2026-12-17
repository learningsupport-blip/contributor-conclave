"use client";

import { startTransition, useActionState, useRef, useState, type MouseEvent } from "react";

import { updateProfileAction, type ProfileFormState } from "@/app/actions/profile";
import { sendSignupOtpAction, verifySignupOtpAction } from "@/app/actions/auth";
import { OtpBoxes } from "@/components/auth/otp-boxes";
import { SubmitButton } from "@/components/auth/submit-button";
import { SelectField } from "@/components/ui/select-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { TextField } from "@/components/ui/text-field";
import { profileDraft, profileDraftChanged, profileDraftKeys, type ProfileDraft } from "@/lib/account/profile-draft";
import type { ProfileBatch, ProfileCampus } from "@/lib/student/profile-completion";

export type ProfileFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  niatId?: string;
  universityName?: string;
  universityId?: string;
  batch?: string;
  batchId?: string;
  mobileNumber?: string;
  githubUsername?: string;
  employeeId?: string;
  showStudent: boolean;
  showMentor: boolean;
  niatCampus?: boolean;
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

export function ProfileForm({
  values,
  campuses = [],
  batches = [],
}: {
  values: ProfileFormValues;
  campuses?: ProfileCampus[];
  batches?: ProfileBatch[];
}) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);

  return (
    <ProfileEditor
      key={JSON.stringify(profileDraft(values))}
      values={values}
      campuses={campuses}
      batches={batches}
      state={state}
      action={action}
      pending={pending}
    />
  );
}

function ProfileEditor({
  values,
  campuses,
  batches,
  state,
  action,
  pending,
}: {
  values: ProfileFormValues;
  campuses: ProfileCampus[];
  batches: ProfileBatch[];
  state: ProfileFormState | undefined;
  action: (payload: FormData) => void;
  pending: boolean;
}) {
  const firstNameRef = useRef<HTMLInputElement>(null);
  const baseline = profileDraft(values);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft>(baseline);
  const [otpState, sendOtp, otpPending] = useActionState(sendSignupOtpAction, undefined);
  const [verifyState, verifyOtp, verifyPending] = useActionState(verifySignupOtpAction, undefined);
  const [otpValue, setOtpValue] = useState("");
  const [sentFor, setSentFor] = useState("");
  const [verifiedFor, setVerifiedFor] = useState("");
  const [verifiedCode, setVerifiedCode] = useState("");
  const dirty = profileDraftChanged(baseline, draft, profileDraftKeys(values));
  const emailKey = draft.email.trim().toLowerCase();
  const emailChanged = emailKey !== baseline.email.trim().toLowerCase();
  const codeSent = emailChanged && sentFor === emailKey && Boolean(otpState?.notice);
  const otpVerified = emailChanged && verifiedFor === emailKey && verifiedCode.length === 6 && verifiedCode === otpValue;

  function update(key: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function chooseUniversity(universityId: string) {
    setDraft((current) => ({
      ...current,
      universityId,
      batchId: batches.some((batch) => batch.id === current.batchId && batch.universityId === universityId) ? current.batchId : "",
    }));
  }

  function sendEmailCode(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    const email = form ? String(new FormData(form).get("email") ?? "") : "";
    setSentFor(email.trim().toLowerCase());
    setVerifiedFor("");
    setVerifiedCode("");
    setOtpValue("");
    const data = new FormData();
    data.set("email", email);
    startTransition(() => {
      sendOtp(data);
    });
  }

  function verifyEmailCode(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    const email = form ? String(new FormData(form).get("email") ?? "") : "";
    const data = new FormData();
    data.set("email", email);
    data.set("otp", otpValue);
    startTransition(() => {
      verifyOtp(data);
    });
  }

  if (verifyState?.notice && otpValue.length === 6 && verifiedCode !== otpValue) {
    setVerifiedCode(otpValue);
    setVerifiedFor(emailKey);
  }

  function startEditing() {
    setEditing(true);
    queueMicrotask(() => firstNameRef.current?.focus());
  }

  const campusChoices =
    campuses.some((campus) => campus.id === draft.universityId) || draft.universityId.length === 0
      ? campuses
      : [{ id: draft.universityId, name: values.universityName ?? "Current campus", location: "" }, ...campuses];
  const batchesForCampus = batches.filter((batch) => batch.universityId === draft.universityId);
  const batchChoices =
    batchesForCampus.some((batch) => batch.id === draft.batchId) || draft.batchId.length === 0
      ? batchesForCampus
      : [{ id: draft.batchId, year: values.batch ?? "Current batch", universityId: draft.universityId }, ...batchesForCampus];
  const columns = values.showStudent ? "grid max-w-3xl gap-4 sm:grid-cols-2" : "flex max-w-xl flex-col gap-4";

  return (
    <form action={action} className={columns}>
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
      <div className="flex flex-col gap-3">
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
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
          </div>
          {values.showStudent && editing && emailChanged ? (
            <button
              type="button"
              onClick={sendEmailCode}
              disabled={otpPending}
              className={`inline-flex h-11 shrink-0 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
            >
              {otpPending ? "Sending…" : codeSent ? "Sent OTP" : "Send OTP"}
            </button>
          ) : null}
        </div>
        {values.showStudent && codeSent ? <OtpBoxes errors={verifyState?.fieldErrors?.otp ?? state?.fieldErrors?.otp} onChange={setOtpValue} /> : null}
        {values.showStudent && codeSent ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={verifyEmailCode}
              disabled={verifyPending || otpValue.length !== 6 || otpVerified}
              className={`inline-flex h-11 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
            >
              {verifyPending ? "Verifying…" : otpVerified ? "Verified" : "Verify"}
            </button>
            {otpVerified ? <p className="text-sm text-moss-700 dark:text-moss-300">OTP verified.</p> : null}
          </div>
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
      </div>
      {values.showStudent ? (
        <TextField id="profile-niat" name="niatId" label="NIAT ID" value={draft.niatId} onChange={(value) => update("niatId", value)} readOnly={!editing} errors={state?.fieldErrors?.niatId} />
      ) : null}
      {values.showStudent && values.niatCampus ? (
        <>
          <SelectField
            id="profile-university"
            name="universityId"
            label="University"
            required
            disabled={!editing}
            value={draft.universityId}
            onChange={chooseUniversity}
            options={[
              { value: "", label: campusChoices.length > 0 ? "Choose a campus" : "No campuses linked to this product" },
              ...campusChoices.map((campus) => ({ value: campus.id, label: campus.location ? `${campus.name}, ${campus.location}` : campus.name })),
            ]}
            errors={state?.fieldErrors?.universityId}
          />
          <SelectField
            id="profile-batch"
            name="batchId"
            label="Batch"
            required
            disabled={!editing}
            value={draft.batchId}
            onChange={(value) => update("batchId", value)}
            options={[
              {
                value: "",
                label: draft.universityId
                  ? batchChoices.length > 0
                    ? "Choose a batch"
                    : "No batches for this campus"
                  : "Choose a campus first",
              },
              ...batchChoices.map((batch) => ({ value: batch.id, label: batch.year })),
            ]}
            errors={state?.fieldErrors?.batchId}
          />
        </>
      ) : null}
      {values.showStudent && !values.niatCampus ? (
        <>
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
        <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      {state?.saved ? <p className="text-sm text-moss-700 sm:col-span-2">Profile updated.</p> : null}
      {editing && dirty ? (
        <div className="sm:col-span-2">
          <SubmitButton pending={pending} disabled={emailChanged && !otpVerified} pendingLabel="Saving…">
            Save profile
          </SubmitButton>
        </div>
      ) : null}
      {editing ? null : (
        <button
          type="button"
          onClick={startEditing}
          className={`inline-flex h-11 w-fit items-center justify-center border border-ink/20 px-5 text-sm font-medium sm:col-span-2 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          Edit profile
        </button>
      )}
    </form>
  );
}
