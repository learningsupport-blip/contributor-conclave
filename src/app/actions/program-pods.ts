"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen } from "@/lib/auth/authorization";
import { duplicateWeekPods, removeProgramPod, savePodSession, saveProgramPod, saveWeekPod } from "@/lib/superadmin/program-pods";
import { saveDirectedSession, saveSessionRecording } from "@/lib/superadmin/program-sessions";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function ids(formData: FormData, name: string): string[] {
  return formData.getAll(name).flatMap((value) => (typeof value === "string" ? [value] : []));
}

function refresh(programId: string, monthId: string) {
  revalidatePath(`/superadmin/programs/${programId}`);
  revalidatePath(`/superadmin/programs/${programId}/months/${monthId}`);
  revalidatePath(`/superadmin/programs/${programId}/months/${monthId}/sessions`);
  revalidatePath(`/mentor/programs/${programId}/pods`);
  revalidatePath(`/student/programs/${programId}`);
  revalidatePath(`/student/programs/${programId}/sprints/${monthId}`);
}

export async function saveProgramPodAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const podId = text(formData, "podId");
  const result = await saveProgramPod(actor.id, {
    programId,
    monthId,
    ...(podId ? { podId } : {}),
    organisationId: text(formData, "organisationId"),
    name: text(formData, "name"),
    mentorId: text(formData, "mentorId"),
    enrollmentIds: ids(formData, "enrollmentIds"),
  });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, monthId);
  return { saved: true };
}

export async function saveWeekPodAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const weekNumber = Number(text(formData, "weekNumber"));
  const podId = text(formData, "podId");
  const result = await saveWeekPod(actor.id, {
    programId,
    monthId,
    weekNumber,
    ...(podId ? { podId } : {}),
    name: text(formData, "name"),
    mentorId: text(formData, "mentorId"),
    discordUrl: text(formData, "discordUrl"),
    enrollmentIds: ids(formData, "enrollmentIds"),
  });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, monthId);
  return { saved: true };
}

export async function duplicateWeekPodsAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const result = await duplicateWeekPods(actor.id, {
    programId,
    monthId,
    weekNumber: Number(text(formData, "weekNumber")),
  });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, monthId);
  return { saved: true };
}

export async function removeProgramPodAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await removeProgramPod(actor.id, programId, text(formData, "podId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, text(formData, "monthId"));
  return { saved: true };
}

export async function savePodSessionAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const sessionId = text(formData, "sessionId");
  const result = await savePodSession(actor.id, {
    programId,
    podId: text(formData, "podId"),
    ...(sessionId ? { sessionId } : {}),
    name: text(formData, "name"),
    startsAt: text(formData, "startsAt"),
    meetingUrl: text(formData, "meetingUrl"),
    externalMentorIds: ids(formData, "mentorIds"),
  });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, text(formData, "monthId"));
  return { saved: true };
}

export async function saveDirectedSessionAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const audience = text(formData, "audience") === "GROUP" ? "GROUP" : "INDIVIDUAL";
  const result = await saveDirectedSession(actor.id, {
    programId,
    monthId,
    name: text(formData, "name"),
    startsAt: text(formData, "startsAt"),
    meetingUrl: text(formData, "meetingUrl"),
    audience,
    mentorIds: ids(formData, "mentorIds"),
    enrollmentIds: ids(formData, "enrollmentIds"),
  });
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, monthId);
  return { saved: true };
}

export async function saveSessionRecordingAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await saveSessionRecording(actor.id, programId, text(formData, "sessionId"), text(formData, "recordingUrl"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, text(formData, "monthId"));
  return { saved: true };
}
