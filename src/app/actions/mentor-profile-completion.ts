"use server";

import { redirect } from "next/navigation";

import { requireMentor } from "@/lib/auth/authorization";
import { toFieldErrors } from "@/lib/auth/validation";
import { completeMentorProfile } from "@/lib/mentor/profile-completion";
import { mentorProfileCompletionSchema } from "@/lib/mentor/profile-completion-validation";

export type MentorProfileCompletionState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function completeMentorProfileAction(
  _state: MentorProfileCompletionState | undefined,
  formData: FormData,
): Promise<MentorProfileCompletionState> {
  const user = await requireMentor();
  const parsed = mentorProfileCompletionSchema.safeParse({
    employeeId: formData.get("employeeId"),
    githubUsername: formData.get("githubUsername"),
    mobileNumber: formData.get("mobileNumber"),
  });
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const result = await completeMentorProfile(user.id, parsed.data);
  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }

  redirect("/mentor/programs");
}
