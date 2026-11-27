"use server";

import { redirect } from "next/navigation";

import { requireStudent } from "@/lib/auth/authorization";
import { toFieldErrors } from "@/lib/auth/validation";
import {
  completeGeneralProfile,
  completeNonNiatProfile,
  completeStudentProfile,
  studentProfileGate,
} from "@/lib/student/profile-completion";
import {
  generalProfileSchema,
  nonNiatProfileSchema,
  profileCompletionSchema,
} from "@/lib/student/profile-completion-validation";

export type ProfileCompletionFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function completeProfileAction(
  _state: ProfileCompletionFormState | undefined,
  formData: FormData,
): Promise<ProfileCompletionFormState> {
  const user = await requireStudent();
  const gate = await studentProfileGate(user.id);
  const result =
    gate.category === "NON_NIAT"
      ? await completeNonNiat(user.id, formData)
      : gate.category === "GENERAL"
        ? await completeGeneral(user.id, formData)
        : await completeNiat(user.id, formData);

  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }

  redirect("/student/overview");
}

async function completeNiat(userId: string, formData: FormData) {
  const parsed = profileCompletionSchema.safeParse({
    mobileNumber: formData.get("mobileNumber"),
    universityId: formData.get("universityId"),
    batchId: formData.get("batchId"),
    niatId: formData.get("niatId"),
    githubUsername: formData.get("githubUsername"),
  });
  if (!parsed.success) {
    return { ok: false as const, fieldErrors: toFieldErrors(parsed.error) };
  }
  return completeStudentProfile(userId, parsed.data);
}

async function completeNonNiat(userId: string, formData: FormData) {
  const parsed = nonNiatProfileSchema.safeParse({
    mobileNumber: formData.get("mobileNumber"),
    collegeName: formData.get("collegeName"),
    githubUsername: formData.get("githubUsername"),
  });
  if (!parsed.success) {
    return { ok: false as const, fieldErrors: toFieldErrors(parsed.error) };
  }
  return completeNonNiatProfile(userId, parsed.data);
}

async function completeGeneral(userId: string, formData: FormData) {
  const parsed = generalProfileSchema.safeParse({
    mobileNumber: formData.get("mobileNumber"),
    githubUsername: formData.get("githubUsername"),
  });
  if (!parsed.success) {
    return { ok: false as const, fieldErrors: toFieldErrors(parsed.error) };
  }
  return completeGeneralProfile(userId, parsed.data);
}
