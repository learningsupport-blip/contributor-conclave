"use server";

import { revalidatePath } from "next/cache";

import { requireMentor, requireStudent } from "@/lib/auth/authorization";
import { submitPrepPullRequest } from "@/lib/prep/submissions";

export type PrepFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
  saved?: boolean;
  message?: string;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

async function submit(role: "STUDENT" | "MENTOR", userId: string, formData: FormData): Promise<PrepFormState> {
  const programId = text(formData, "programId");
  const result = await submitPrepPullRequest(userId, role, {
    programId,
    organisationId: text(formData, "organisationId"),
    pullRequestUrl: text(formData, "pullRequestUrl"),
  });
  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }
  if (role === "STUDENT") {
    revalidatePath(`/student/programs/${programId}`);
    revalidatePath(`/student/programs/${programId}/prep`);
  } else {
    revalidatePath("/mentor/programs");
    revalidatePath(`/mentor/programs/${programId}/prep`);
  }
  return { saved: true, message: result.message };
}

export async function submitStudentPrepAction(_state: PrepFormState | undefined, formData: FormData): Promise<PrepFormState> {
  const user = await requireStudent();
  return submit("STUDENT", user.id, formData);
}

export async function submitMentorPrepAction(_state: PrepFormState | undefined, formData: FormData): Promise<PrepFormState> {
  const user = await requireMentor();
  return submit("MENTOR", user.id, formData);
}
