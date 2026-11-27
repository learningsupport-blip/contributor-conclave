"use server";

import { revalidatePath } from "next/cache";

import { requireStudent } from "@/lib/auth/authorization";
import { enrollInProgram, requestOrganisationChange, saveOrganisationChoices, saveOrganisationReselection } from "@/lib/student/program-enrollment";

export type EnrollmentFormState = {
  formError?: string;
  requested?: boolean;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function enrollInProgramAction(
  _state: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  const student = await requireStudent();
  const programId = formData.get("programId");
  const result = await enrollInProgram(
    student.id,
    typeof programId === "string" ? programId : "",
    formData.get("acknowledged") === "yes",
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  revalidatePath("/student/overview");
  return {};
}

export async function saveOrganisationChoicesAction(
  _state: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  const student = await requireStudent();
  const programId = formData.get("programId");
  const result = await saveOrganisationChoices(
    student.id,
    typeof programId === "string" ? programId : "",
    text(formData, "primaryOrganisationId"),
    text(formData, "secondaryOrganisationId"),
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  revalidatePath("/student/overview");
  revalidatePath("/student/programs");
  return {};
}

export async function requestOrganisationChangeAction(
  _state: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  const student = await requireStudent();
  const programId = formData.get("programId");
  const id = typeof programId === "string" ? programId : "";
  const result = await requestOrganisationChange(student.id, id);
  if (!result.ok) {
    return { formError: result.message };
  }
  revalidatePath("/student/overview");
  revalidatePath("/student/programs");
  revalidatePath(`/student/programs/${id}`);
  revalidatePath(`/superadmin/programs/${id}/enrollment`);
  return { requested: true };
}

export async function saveOrganisationReselectionAction(
  _state: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  const student = await requireStudent();
  const programId = formData.get("programId");
  const result = await saveOrganisationReselection(
    student.id,
    typeof programId === "string" ? programId : "",
    text(formData, "primaryOrganisationId"),
  );
  if (!result.ok) {
    return { formError: result.message };
  }
  revalidatePath("/student/overview");
  revalidatePath("/student/programs");
  return {};
}
