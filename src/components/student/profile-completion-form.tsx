"use client";

import { useActionState, useState } from "react";

import { completeProfileAction, type ProfileCompletionFormState } from "@/app/actions/profile-completion";
import { Field } from "@/components/auth/field";
import { SubmitButton } from "@/components/auth/submit-button";
import { SelectField } from "@/components/ui/select-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import type { ProfileBatch, ProfileCampus } from "@/lib/student/profile-completion";
import type { ProductCategory } from "@/lib/superadmin/product-validation";

function MobileRow({
  label,
  prefix,
  errors,
}: {
  label: string;
  prefix: string;
  errors?: string[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="mobileNumber" className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 items-center border border-ink/15 px-3 text-sm dark:border-paper/20" aria-hidden="true">
          {prefix}
        </span>
        <input
          id="mobileNumber"
          name="mobileNumber"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          required
          aria-invalid={errors ? true : undefined}
          aria-describedby={errors ? "mobileNumber-error" : undefined}
          className={`min-w-0 flex-1 ${controlClass}`}
        />
        <button
          type="button"
          className={`inline-flex h-11 shrink-0 items-center justify-center border border-ink/40 px-4 text-sm font-medium dark:border-paper/40 ${buttonCorners} ${focusRing}`}
        >
          Send OTP
        </button>
      </div>
      {errors ? (
        <p id="mobileNumber-error" role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function ProfileCompletionForm({
  category,
  campuses,
  batches,
}: {
  category: ProductCategory;
  campuses: ProfileCampus[];
  batches: ProfileBatch[];
}) {
  const [state, action, pending] = useActionState(completeProfileAction, undefined as ProfileCompletionFormState | undefined);
  const [universityId, setUniversityId] = useState("");
  const errors = state?.fieldErrors;
  const batchesForCampus = batches.filter((batch) => batch.universityId === universityId);

  if (category === "GENERAL") {
    return (
      <form action={action} className="flex flex-col gap-5">
        <MobileRow label="Mobile Number" prefix="+91" errors={errors?.mobileNumber} />
        <Field id="githubUsername" name="githubUsername" label="GitHub Username" autoComplete="username" errors={errors?.githubUsername} />
        {state?.formError ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        ) : null}
        <SubmitButton pending={pending}>Complete Profile</SubmitButton>
      </form>
    );
  }

  if (category === "NON_NIAT") {
    return (
      <form action={action} className="flex flex-col gap-5">
        <MobileRow label="Portal Linked Mobile Number" prefix="+91" errors={errors?.mobileNumber} />
        <Field id="collegeName" name="collegeName" label="College Name" autoComplete="organization" errors={errors?.collegeName} />
        <Field id="githubUsername" name="githubUsername" label="GitHub Username" autoComplete="username" errors={errors?.githubUsername} />
        {state?.formError ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        ) : null}
        <SubmitButton pending={pending}>Complete Profile</SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <MobileRow label="Portal Linked Mobile Number" prefix="+91" errors={errors?.mobileNumber} />
      <SelectField
        id="universityId"
        name="universityId"
        label="NIAT Campus"
        required
        value={universityId}
        onChange={setUniversityId}
        options={[
          { value: "", label: campuses.length > 0 ? "Choose a campus" : "No campuses linked to this product" },
          ...campuses.map((campus) => ({ value: campus.id, label: `${campus.name}, ${campus.location}` })),
        ]}
        errors={errors?.universityId}
      />
      <SelectField
        id="batchId"
        name="batchId"
        label="Batch"
        required
        defaultValue=""
        key={universityId}
        options={[
          {
            value: "",
            label: universityId
              ? batchesForCampus.length > 0
                ? "Choose a batch"
                : "No batches for this campus"
              : "Choose a campus first",
          },
          ...batchesForCampus.map((batch) => ({ value: batch.id, label: batch.year })),
        ]}
        errors={errors?.batchId}
      />
      <Field id="niatId" name="niatId" label="NIAT ID" autoComplete="off" errors={errors?.niatId} />
      <Field id="githubUsername" name="githubUsername" label="GitHub Username" autoComplete="username" errors={errors?.githubUsername} />
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      <SubmitButton pending={pending}>Complete Profile</SubmitButton>
    </form>
  );
}
