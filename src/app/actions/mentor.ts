"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireMentor } from "@/lib/auth/authorization";
import { parseUuid } from "@/lib/mentor/access";
import { sendMessage } from "@/lib/mentor/chat";
import { submitMentorRaisedPullRequest } from "@/lib/mentor/raised-pull-requests";
import { postReview, startReview } from "@/lib/mentor/reviews";

export type MentorFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

const returnPathPattern =
  /^\/mentor(?:\/(?:students|pull-requests|reviews|history|profile)(?:\/[0-9a-fA-F-]{36})?)?$/;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function mentorPath(value: FormDataEntryValue | null, fallback: string): string {
  if (typeof value !== "string" || !returnPathPattern.test(value)) {
    return fallback;
  }
  return value;
}

function refreshMentorViews(submissionId: string, programId: string | null) {
  revalidatePath("/mentor");
  revalidatePath("/mentor/students");
  revalidatePath("/mentor/pull-requests");
  revalidatePath(`/mentor/pull-requests/${submissionId}`);
  revalidatePath("/mentor/reviews");
  revalidatePath("/mentor/history");
  revalidatePath("/mentor/programs");
  if (programId) {
    revalidatePath(`/mentor/programs/${programId}/pull-requests`);
    revalidatePath(`/mentor/programs/${programId}/pull-requests/${submissionId}`);
  }
  revalidatePath("/student");
  revalidatePath("/student/submissions");
  revalidatePath("/student/mentor");
  revalidatePath("/student/chat");
}

function reviewProgramId(value: string): string | null {
  return parseUuid(value);
}

export async function startReviewAction(
  _state: MentorFormState | undefined,
  formData: FormData,
): Promise<MentorFormState> {
  const mentor = await requireMentor();
  const programId = reviewProgramId(text(formData, "programId"));
  const result = programId
    ? await startReview(mentor.id, text(formData, "submissionId"), programId)
    : await startReview(mentor.id, text(formData, "submissionId"));
  if (!result.ok) {
    return { formError: result.message };
  }

  refreshMentorViews(result.data.submissionId, programId);
  redirect(
    programId
      ? `/mentor/programs/${programId}/pull-requests/${result.data.submissionId}?started=1`
      : `/mentor/pull-requests/${result.data.submissionId}?started=1`,
  );
}

export async function postReviewAction(
  _state: MentorFormState | undefined,
  formData: FormData,
): Promise<MentorFormState> {
  const mentor = await requireMentor();
  const programId = reviewProgramId(text(formData, "programId"));
  const review = {
    decision: text(formData, "decision"),
    comment: text(formData, "comment"),
  };
  const result = programId
    ? await postReview(mentor.id, text(formData, "submissionId"), review, programId)
    : await postReview(mentor.id, text(formData, "submissionId"), review);
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }

  refreshMentorViews(result.data.submissionId, programId);
  redirect(
    programId
      ? `/mentor/programs/${programId}/pull-requests/${result.data.submissionId}?reviewed=1`
      : `/mentor/pull-requests/${result.data.submissionId}?reviewed=1`,
  );
}

export async function sendMessageAction(
  _state: MentorFormState | undefined,
  formData: FormData,
): Promise<MentorFormState> {
  const mentor = await requireMentor();
  const result = await sendMessage(mentor.id, text(formData, "submissionId"), text(formData, "body"));
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }

  refreshMentorViews(result.data.submissionId, null);
  const path = mentorPath(formData.get("returnTo"), `/mentor/pull-requests/${result.data.submissionId}`);
  redirect(`${path}?sent=1`);
}

export async function submitRaisedPullRequestAction(
  _state: MentorFormState | undefined,
  formData: FormData,
): Promise<MentorFormState> {
  const mentor = await requireMentor();
  const result = await submitMentorRaisedPullRequest(mentor.id, {
    organisationId: text(formData, "organisationId"),
    pullRequestUrl: text(formData, "pullRequestUrl"),
  });
  if (!result.ok) {
    return { formError: result.message, fieldErrors: result.fieldErrors };
  }

  revalidatePath("/mentor/raised-prs");
  revalidatePath("/superadmin/pull-requests", "layout");
  return {};
}
