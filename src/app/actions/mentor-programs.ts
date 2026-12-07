"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen, requireMentor } from "@/lib/auth/authorization";
import {
  enrollMentorInProgram,
  requestMentorOrganisationChange,
  saveMentorProgramOrganisations,
  setMentorOrganisationsUnlocked,
  setMentorProgramOrganisations,
} from "@/lib/mentor/program-enrollment";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function organisationIds(formData: FormData): string[] {
  return formData.getAll("organisationIds").flatMap((value) => (typeof value === "string" ? [value] : []));
}

function refresh(programId: string, mentorUserId: string) {
  revalidatePath("/mentor");
  revalidatePath("/mentor/programs");
  revalidatePath(`/superadmin/programs/${programId}/enrollment`);
  revalidatePath("/superadmin/mentors");
  revalidatePath(`/superadmin/mentors/${mentorUserId}`);
  revalidatePath(`/superadmin/programs/${programId}`);
}

export async function enrollMentorInProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const mentor = await requireMentor();
  const programId = text(formData, "programId");
  const result = await enrollMentorInProgram(
    mentor.id,
    programId,
    organisationIds(formData),
    formData.get("acknowledged") === "yes",
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, mentor.id);
  return { saved: true };
}

export async function saveMentorProgramOrganisationsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const mentor = await requireMentor();
  const programId = text(formData, "programId");
  const result = await saveMentorProgramOrganisations(mentor.id, programId, organisationIds(formData));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, mentor.id);
  return { saved: true };
}

export async function requestMentorOrganisationChangeAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const mentor = await requireMentor();
  const programId = text(formData, "programId");
  const result = await requestMentorOrganisationChange(mentor.id, programId);
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, mentor.id);
  return { saved: true };
}

export async function setMentorOrganisationsUnlockedAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("mentors");
  const programId = text(formData, "programId");
  const mentorUserId = text(formData, "mentorUserId");
  const result = await setMentorOrganisationsUnlocked(actor.id, mentorUserId, programId, text(formData, "unlocked") === "true");
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, mentorUserId);
  return { saved: true };
}

export async function setMentorProgramOrganisationsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("mentors");
  const programId = text(formData, "programId");
  const result = await setMentorProgramOrganisations(actor.id, text(formData, "mentorUserId"), programId, organisationIds(formData));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, text(formData, "mentorUserId"));
  return { saved: true };
}
