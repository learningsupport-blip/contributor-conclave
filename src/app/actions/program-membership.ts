"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen } from "@/lib/auth/authorization";
import {
  enrollMentorOnProgram,
  enrollStudentOnProgram,
  removeMentorFromProgram,
  removeStudentFromProgram,
  setEnrolledStudentOrganisations,
  setStudentOrganisationsUnlocked,
} from "@/lib/superadmin/program-enrollment";
import {
  setEnrolledMentorOrganisations,
  setEnrolledMentorOrganisationsUnlocked,
} from "@/lib/mentor/program-enrollment";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function refresh(programId: string) {
  revalidatePath(`/superadmin/programs/${programId}`);
  revalidatePath(`/superadmin/programs/${programId}/enrollment`);
  revalidatePath("/student/overview");
  revalidatePath(`/student/programs/${programId}`);
  revalidatePath("/mentor");
  revalidatePath("/mentor/programs");
}

export async function enrollStudentOnProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await enrollStudentOnProgram(actor.id, programId, text(formData, "userId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function removeStudentFromProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await removeStudentFromProgram(actor.id, programId, text(formData, "userId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function enrollMentorOnProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await enrollMentorOnProgram(actor.id, programId, text(formData, "userId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function removeMentorFromProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await removeMentorFromProgram(actor.id, programId, text(formData, "userId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function setStudentOrganisationsUnlockedAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setStudentOrganisationsUnlocked(actor.id, programId, text(formData, "userId"), text(formData, "unlocked") === "true");
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function setEnrolledStudentOrganisationsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setEnrolledStudentOrganisations(
    actor.id,
    programId,
    text(formData, "userId"),
    text(formData, "primaryOrganisationId"),
    text(formData, "secondaryOrganisationId"),
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function setEnrolledMentorOrganisationsUnlockedAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setEnrolledMentorOrganisationsUnlocked(
    actor.id,
    programId,
    text(formData, "userId"),
    text(formData, "unlocked") === "true",
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  revalidatePath(`/superadmin/mentors/${text(formData, "userId")}`);
  return { saved: true };
}

export async function setEnrolledMentorOrganisationsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setEnrolledMentorOrganisations(
    actor.id,
    programId,
    text(formData, "userId"),
    formData.getAll("organisationIds").flatMap((value) => (typeof value === "string" ? [value] : [])),
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  revalidatePath(`/superadmin/mentors/${text(formData, "userId")}`);
  return { saved: true };
}
