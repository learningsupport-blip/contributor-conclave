"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen } from "@/lib/auth/authorization";
import { removeProgramSession, saveProgramSession } from "@/lib/superadmin/program-sessions";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function mentorIds(formData: FormData): string[] {
  return formData.getAll("mentorIds").flatMap((value) => (typeof value === "string" ? [value] : []));
}

function refresh(programId: string, monthId: string, weekNumber?: string) {
  revalidatePath("/superadmin/programs");
  revalidatePath(`/superadmin/programs/${programId}`);
  revalidatePath(`/superadmin/programs/${programId}/months/${monthId}`);
  revalidatePath(`/superadmin/programs/${programId}/months/${monthId}/sessions`);
  if (weekNumber) {
    revalidatePath(`/superadmin/programs/${programId}/months/${monthId}/sessions/weeks/${weekNumber}`);
  }
  revalidatePath(`/student/programs/${programId}`);
  revalidatePath(`/student/programs/${programId}/sprints/${monthId}`);
  if (weekNumber) {
    revalidatePath(`/student/programs/${programId}/sprints/${monthId}/weeks/${weekNumber}`);
  }
}

export async function saveProgramSessionAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const sessionId = text(formData, "sessionId");
  const result = await saveProgramSession(actor.id, {
    programId,
    monthId,
    ...(sessionId ? { sessionId } : {}),
    name: text(formData, "name"),
    startsAt: text(formData, "startsAt"),
    meetingUrl: text(formData, "meetingUrl"),
    mentorIds: mentorIds(formData),
  });
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }
  refresh(programId, monthId, text(formData, "weekNumber"));
  return { saved: true };
}

export async function removeProgramSessionAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await removeProgramSession(actor.id, programId, text(formData, "sessionId"));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId, text(formData, "monthId"), text(formData, "weekNumber"));
  return { saved: true };
}
