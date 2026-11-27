"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen } from "@/lib/auth/authorization";
import {
  grantSprintProgress,
  setReselectionOpen,
  setStudentOrganisations,
  setStudentOrganisationsUnlocked,
  setSubmissionMerged,
} from "@/lib/superadmin/student-programs";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function refresh(studentUserId: string, programId: string) {
  revalidatePath("/superadmin/students");
  revalidatePath(`/superadmin/students/${studentUserId}`);
  revalidatePath("/student/overview");
  revalidatePath(`/student/programs/${programId}`);
}

export async function setStudentOrganisationsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("students");
  const studentUserId = text(formData, "studentUserId");
  const programId = text(formData, "programId");
  const result = await setStudentOrganisations(actor.id, studentUserId, programId, text(formData, "primaryOrganisationId"), text(formData, "secondaryOrganisationId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(studentUserId, programId);
  return { saved: true };
}

export async function setStudentOrganisationsUnlockedAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("students");
  const studentUserId = text(formData, "studentUserId");
  const programId = text(formData, "programId");
  const result = await setStudentOrganisationsUnlocked(actor.id, studentUserId, programId, text(formData, "unlocked") === "true");
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(studentUserId, programId);
  return { saved: true };
}

export async function setReselectionOpenAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("students");
  const studentUserId = text(formData, "studentUserId");
  const programId = text(formData, "programId");
  const scope = text(formData, "scope") === "program" ? "program" : "student";
  const result = await setReselectionOpen(actor.id, { studentUserId, programId, scope, open: text(formData, "open") === "true" });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(studentUserId, programId);
  return { saved: true };
}

export async function grantSprintProgressAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("students");
  const studentUserId = text(formData, "studentUserId");
  const programId = text(formData, "programId");
  const result = await grantSprintProgress(actor.id, studentUserId, programId, text(formData, "monthId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(studentUserId, programId);
  return { saved: true };
}

export async function setSubmissionMergedAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("students");
  const studentUserId = text(formData, "studentUserId");
  const result = await setSubmissionMerged(actor.id, studentUserId, text(formData, "submissionId"), text(formData, "merged") === "true");
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(studentUserId, text(formData, "programId"));
  return { saved: true };
}
