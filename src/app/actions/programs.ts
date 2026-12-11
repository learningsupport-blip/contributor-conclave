"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { toFieldErrors } from "@/lib/auth/validation";
import { requireScreen } from "@/lib/auth/authorization";
import { programSchema, sprintDesignSchema, timelineItemSchema } from "@/lib/superadmin/program-validation";
import {
  addProgramMilestone,
  addProgramSprint,
  addProgramWeek,
  createProgram,
  removeProgramMilestone,
  removeProgramSprint,
  removeProgramWeek,
  setLinkedOrganisationLimit,
  setMentorOrganisationCount,
  setProgramActive,
  setStudentOrganisationCount,
  updateProgram,
  updateProgramSprint,
} from "@/lib/superadmin/programs";
import { recordObservedRequest } from "@/lib/superadmin/request-log";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function productIds(formData: FormData): string[] {
  return formData.getAll("productIds").flatMap((value) => (typeof value === "string" ? [value] : []));
}

function organisationIds(formData: FormData): string[] {
  return formData.getAll("organisationIds").flatMap((value) => (typeof value === "string" ? [value] : []));
}

async function observed(
  path: string,
  operation: string,
  ok: boolean,
  actor: Awaited<ReturnType<typeof requireScreen>>,
  startedAt: number,
) {
  await recordObservedRequest({
    path,
    method: "POST",
    startedAt,
    statusCode: ok ? 200 : 400,
    user: actor,
    operation,
    area: "OTHER",
  });
}

function refresh(programId: string, monthId?: string) {
  revalidatePath("/superadmin/programs");
  revalidatePath(`/superadmin/programs/${programId}`);
  revalidatePath("/student/overview");
  if (monthId) {
    revalidatePath(`/superadmin/programs/${programId}/months/${monthId}`);
    revalidatePath(`/superadmin/programs/${programId}/months/${monthId}/qualify`);
    revalidatePath(`/superadmin/programs/${programId}/months/${monthId}/sessions`);
  }
}

export async function createProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const parsed = programSchema.safeParse({
    name: text(formData, "name"),
    productIds: productIds(formData),
    startsOn: text(formData, "startsOn"),
    endsOn: text(formData, "endsOn"),
    organisationIds: organisationIds(formData),
    linkedOrganisationLimit: text(formData, "linkedOrganisationLimit") || undefined,
  });
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const result = await createProgram(actor.id, parsed.data);
  await observed("/superadmin/programs", result.ok ? "Created a program" : "Program create failed", result.ok, actor, startedAt);
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }

  revalidatePath("/superadmin/programs");
  revalidatePath("/student/overview");
  redirect(`/superadmin/programs/${result.data.id}`);
}

export async function setProgramActiveAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setProgramActive(actor.id, programId, text(formData, "active") === "true");
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  revalidatePath("/student/overview");
  revalidatePath(`/student/programs/${programId}`);
  return { saved: true };
}

export async function setMentorOrganisationCountAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const count = Number(text(formData, "count"));
  const result = await setMentorOrganisationCount(actor.id, programId, count);
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  revalidatePath(`/superadmin/programs/${programId}/enrollment`);
  revalidatePath("/mentor");
  revalidatePath("/mentor/programs");
  return { saved: true };
}

export async function setLinkedOrganisationLimitAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setLinkedOrganisationLimit(actor.id, programId, Number(text(formData, "limit")));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function setStudentOrganisationCountAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const programId = text(formData, "programId");
  const result = await setStudentOrganisationCount(actor.id, programId, Number(text(formData, "count")));
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  revalidatePath(`/superadmin/programs/${programId}/enrollment`);
  revalidatePath("/student/overview");
  revalidatePath(`/student/programs/${programId}`);
  return { saved: true };
}

export async function updateProgramAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const programId = text(formData, "programId");
  const parsed = programSchema.safeParse({
    name: text(formData, "name"),
    productIds: productIds(formData),
    startsOn: text(formData, "startsOn"),
    endsOn: text(formData, "endsOn"),
    organisationIds: organisationIds(formData),
  });
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const result = await updateProgram(actor.id, programId, parsed.data);
  await observed(
    `/superadmin/programs/${programId}`,
    result.ok ? "Updated a program" : "Program update failed",
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }

  refresh(programId);
  return { saved: true };
}

export async function updateProgramSprintAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const programId = text(formData, "programId");
  const parsed = sprintDesignSchema.safeParse({
    sprintName: text(formData, "sprintName"),
    monthlyPullRequests: text(formData, "monthlyPullRequests"),
    weeklyPullRequests: text(formData, "weeklyPullRequests"),
    mentorMonthlyPullRequests: text(formData, "mentorMonthlyPullRequests"),
    mentorWeeklyPullRequests: text(formData, "mentorWeeklyPullRequests"),
  });
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const result = await updateProgramSprint(actor.id, programId, text(formData, "monthId"), parsed.data);
  await observed(
    `/superadmin/programs/${programId}`,
    result.ok ? "Updated a program sprint" : "Program sprint update failed",
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }
  refresh(programId, text(formData, "monthId"));
  return { saved: true };
}

export async function addProgramWeekAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const programId = text(formData, "programId");
  const result = await addProgramWeek(actor.id, programId, text(formData, "monthId"));
  await observed(
    `/superadmin/programs/${programId}`,
    result.ok ? "Added a program week" : "Program week add failed",
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function removeProgramWeekAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const programId = text(formData, "programId");
  const result = await removeProgramWeek(actor.id, programId, text(formData, "weekId"));
  await observed(
    `/superadmin/programs/${programId}`,
    result.ok ? "Removed a program week" : "Program week remove failed",
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

async function addItem(
  formData: FormData,
  kind: "milestone" | "sprint",
): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const parsed = timelineItemSchema.safeParse({
    programId: text(formData, "programId"),
    monthId: text(formData, "monthId"),
    weekId: text(formData, "weekId"),
    name: text(formData, "name"),
  });
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const placement = {
    programId: parsed.data.programId,
    name: parsed.data.name,
    ...(parsed.data.monthId ? { monthId: parsed.data.monthId } : {}),
    ...(parsed.data.weekId ? { weekId: parsed.data.weekId } : {}),
  };
  const result = kind === "milestone" ? await addProgramMilestone(actor.id, placement) : await addProgramSprint(actor.id, placement);
  await observed(
    `/superadmin/programs/${parsed.data.programId}`,
    result.ok ? `Added a program ${kind}` : `Program ${kind} add failed`,
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }
  refresh(parsed.data.programId);
  return { saved: true };
}

export async function addProgramMilestoneAction(_state: OrganisationFormState | undefined, formData: FormData) {
  return addItem(formData, "milestone");
}

export async function addProgramSprintAction(_state: OrganisationFormState | undefined, formData: FormData) {
  return addItem(formData, "sprint");
}

async function removeNamedItem(formData: FormData, kind: "milestone" | "sprint"): Promise<OrganisationFormState> {
  const actor = await requireScreen("programs");
  const startedAt = Date.now();
  const programId = text(formData, "programId");
  const itemId = text(formData, kind === "milestone" ? "milestoneId" : "sprintId");
  const result =
    kind === "milestone"
      ? await removeProgramMilestone(actor.id, programId, itemId)
      : await removeProgramSprint(actor.id, programId, itemId);
  await observed(
    `/superadmin/programs/${programId}`,
    result.ok ? `Removed a program ${kind}` : `Program ${kind} remove failed`,
    result.ok,
    actor,
    startedAt,
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  refresh(programId);
  return { saved: true };
}

export async function removeProgramMilestoneAction(_state: OrganisationFormState | undefined, formData: FormData) {
  return removeNamedItem(formData, "milestone");
}

export async function removeProgramSprintAction(_state: OrganisationFormState | undefined, formData: FormData) {
  return removeNamedItem(formData, "sprint");
}
