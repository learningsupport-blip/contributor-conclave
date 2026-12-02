import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { github } from "@/lib/github";
import type { GitHubResult } from "@/lib/github/types";
import { logError } from "@/lib/log";
import type { MentorProfileCompletionInput } from "@/lib/mentor/profile-completion-validation";

export const MENTOR_PROFILE_COMPLETION_PATH = "/mentor/profile-completion";

export type MentorProfileGate = {
  required: boolean;
  complete: boolean;
  employeeId: string;
  githubUsername: string;
};

type GithubLookup = {
  getProfile(username: string): Promise<GitHubResult<unknown>>;
};

const openGate: MentorProfileGate = {
  required: false,
  complete: true,
  employeeId: "",
  githubUsername: "",
};

export async function mentorProfileGate(userId: string): Promise<MentorProfileGate> {
  const profile = await db.mentorProfile.findUnique({
    where: { userId },
    select: {
      employeeId: true,
      mobileNumber: true,
      user: { select: { githubAccount: { select: { username: true } } } },
    },
  });

  if (!profile) {
    return openGate;
  }

  const githubUsername = profile.user.githubAccount?.username ?? "";
  const complete = Boolean(profile.employeeId && profile.mobileNumber && githubUsername);
  return {
    required: true,
    complete,
    employeeId: profile.employeeId ?? "",
    githubUsername,
  };
}

export async function completeMentorProfile(
  userId: string,
  input: MentorProfileCompletionInput,
  lookup: GithubLookup = github,
): Promise<{ ok: true } | { ok: false; formError?: string; fieldErrors?: Record<string, string[]> }> {
  const gate = await mentorProfileGate(userId);
  if (!gate.required) {
    return { ok: false, formError: "This account does not use the mentor profile." };
  }
  if (gate.complete) {
    return { ok: true };
  }

  const githubProfile = await lookup.getProfile(input.githubUsername);
  if (!githubProfile.ok) {
    return { ok: false, fieldErrors: { githubUsername: [githubProfile.message] } };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.mentorProfile.update({
        where: { userId },
        data: { employeeId: input.employeeId, mobileNumber: input.mobileNumber },
      });
      await tx.gitHubAccount.upsert({
        where: { userId },
        update: { username: input.githubUsername },
        create: { userId, username: input.githubUsername },
      });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const detail = JSON.stringify(error.meta ?? "").toLowerCase();
      if (detail.includes("username")) {
        return { ok: false, fieldErrors: { githubUsername: ["This GitHub username is already registered."] } };
      }
      if (detail.includes("employee_id")) {
        return { ok: false, fieldErrors: { employeeId: ["This employee ID is already registered."] } };
      }
    }
    logError("mentor_profile_completion_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, formError: "The profile could not be saved." };
  }
}
