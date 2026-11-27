"use server";

import { revalidatePath } from "next/cache";

import { requireStudent } from "@/lib/auth/authorization";
import { submitWeekAssignment, validateWeekAssignment } from "@/lib/student/week-assignment";

export type WeekAssignmentFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
  valid?: boolean;
  url?: string;
  entered?: string;
  message?: string;
  saved?: boolean;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function weekPullRequestAction(
  _state: WeekAssignmentFormState | undefined,
  formData: FormData,
): Promise<WeekAssignmentFormState> {
  const user = await requireStudent();
  const programId = text(formData, "programId");
  const monthId = text(formData, "monthId");
  const weekNumber = Number(text(formData, "weekNumber"));
  const pullRequestUrl = text(formData, "pullRequestUrl");
  if (!Number.isInteger(weekNumber) || weekNumber < 1) {
    return { formError: "This week is not open for pull requests." };
  }
  const input = { programId, monthId, weekNumber, pullRequestUrl };
  const intent = text(formData, "intent");
  const result = intent === "submit" ? await submitWeekAssignment(user.id, input) : await validateWeekAssignment(user.id, input);
  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }
  if (intent === "submit") {
    revalidatePath(`/student/programs/${programId}`);
    revalidatePath(`/student/programs/${programId}/sprints/${monthId}`);
    revalidatePath(`/student/programs/${programId}/sprints/${monthId}/weeks/${weekNumber}`);
    return { saved: true, valid: true, url: result.url, entered: pullRequestUrl.trim(), message: "Pull request submitted for this week." };
  }
  return { valid: true, url: result.url, entered: pullRequestUrl.trim(), message: result.message };
}
