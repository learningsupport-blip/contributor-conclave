import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { github } from "@/lib/github";
import type { GitHubResult } from "@/lib/github/types";
import { logError } from "@/lib/log";
import type { GeneralProfileInput, NonNiatProfileInput, ProfileCompletionInput } from "@/lib/student/profile-completion-validation";
import type { ProductCategory } from "@/lib/superadmin/product-validation";

export const PROFILE_COMPLETION_PATH = "/student/profile-completion";

/** Routes a student may open before the profile form is finished. Logout stays available. */
export function profileCompletionAllows(pathname: string, completionPath = PROFILE_COMPLETION_PATH): boolean {
  return (
    pathname === completionPath ||
    pathname === "/login" ||
    pathname === "/auth/end" ||
    pathname.startsWith("/auth/")
  );
}

export type ProfileCampus = { id: string; name: string; location: string };
export type ProfileBatch = { id: string; year: string; universityId: string | null };

export type ProfileCompletionGate = {
  required: boolean;
  complete: boolean;
  category: ProductCategory | null;
  campuses: ProfileCampus[];
  batches: ProfileBatch[];
};

type GithubLookup = {
  getProfile(username: string): Promise<GitHubResult<unknown>>;
};

const emptyGate: ProfileCompletionGate = {
  required: false,
  complete: true,
  category: null,
  campuses: [],
  batches: [],
};

export async function studentProfileGate(userId: string): Promise<ProfileCompletionGate> {
  const profile = await db.studentProfile.findUnique({
    where: { userId },
    select: {
      niatId: true,
      mobileNumber: true,
      universityId: true,
      universityName: true,
      batchId: true,
      user: { select: { githubAccount: { select: { id: true } } } },
      product: {
        select: {
          category: true,
          universities: {
            select: { university: { select: { id: true, name: true, location: true } } },
          },
          batches: {
            select: { batch: { select: { id: true, year: true, universityId: true } } },
          },
        },
      },
    },
  });

  if (!profile?.product) {
    return emptyGate;
  }

  const category = profile.product.category;
  const campuses = profile.product.universities
    .map((link) => link.university)
    .sort((left, right) => left.name.localeCompare(right.name));
  const batches = profile.product.batches
    .map((link) => link.batch)
    .sort((left, right) => right.year.localeCompare(left.year));
  const complete =
    category === "NIAT"
      ? Boolean(
          profile.niatId &&
            profile.mobileNumber &&
            profile.universityId &&
            profile.batchId &&
            profile.user.githubAccount,
        )
      : category === "NON_NIAT"
        ? Boolean(profile.mobileNumber && profile.universityName && profile.user.githubAccount)
        : Boolean(profile.mobileNumber && profile.user.githubAccount);

  return { required: true, complete, category, campuses, batches };
}

export async function completeStudentProfile(
  userId: string,
  input: ProfileCompletionInput,
  lookup: GithubLookup = github,
): Promise<{ ok: true } | { ok: false; formError?: string; fieldErrors?: Record<string, string[]> }> {
  const gate = await studentProfileGate(userId);
  if (gate.category !== "NIAT") {
    return { ok: false, formError: "This account does not use the NIAT profile." };
  }
  if (gate.complete) {
    return { ok: true };
  }

  const campus = gate.campuses.find((item) => item.id === input.universityId);
  const batch = gate.batches.find((item) => item.id === input.batchId);
  if (!campus) {
    return { ok: false, fieldErrors: { universityId: ["Choose a campus linked to your product."] } };
  }
  if (!batch || batch.universityId !== campus.id) {
    return { ok: false, fieldErrors: { batchId: ["Choose a batch for this campus."] } };
  }

  const githubProfile = await lookup.getProfile(input.githubUsername);
  if (!githubProfile.ok) {
    return { ok: false, fieldErrors: { githubUsername: [githubProfile.message] } };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.studentProfile.update({
        where: { userId },
        data: {
          mobileNumber: input.mobileNumber,
          universityId: campus.id,
          universityName: campus.name,
          batchId: batch.id,
          batch: batch.year,
          niatId: input.niatId,
        },
      });
      await tx.gitHubAccount.create({
        data: { userId, username: input.githubUsername },
      });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = `${JSON.stringify(error.meta?.target ?? "")} ${error.message}`.toLowerCase();
      if (target.includes("niat")) {
        return { ok: false, fieldErrors: { niatId: ["This NIAT ID is already registered."] } };
      }
      if (target.includes("username")) {
        return { ok: false, fieldErrors: { githubUsername: ["This GitHub username is already registered."] } };
      }
    }
    logError("profile_completion_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, formError: "The profile could not be saved." };
  }
}

async function acceptedGithub(username: string, lookup: GithubLookup) {
  const profile = await lookup.getProfile(username);
  if (!profile.ok) {
    return { ok: false as const, fieldErrors: { githubUsername: [profile.message] } };
  }
  return { ok: true as const };
}

function savedProfileError(error: unknown): { ok: false; fieldErrors?: Record<string, string[]>; formError?: string } {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const target = `${JSON.stringify(error.meta?.target ?? "")} ${error.message}`.toLowerCase();
    if (target.includes("username")) {
      return { ok: false, fieldErrors: { githubUsername: ["This GitHub username is already registered."] } };
    }
  }
  logError("profile_completion_failed", { name: error instanceof Error ? error.name : "Error" });
  return { ok: false, formError: "The profile could not be saved." };
}

export async function completeNonNiatProfile(
  userId: string,
  input: NonNiatProfileInput,
  lookup: GithubLookup = github,
): Promise<{ ok: true } | { ok: false; formError?: string; fieldErrors?: Record<string, string[]> }> {
  const gate = await studentProfileGate(userId);
  if (gate.category !== "NON_NIAT") {
    return { ok: false, formError: "This account does not use the Non NIAT profile." };
  }
  if (gate.complete) {
    return { ok: true };
  }

  const githubProfile = await acceptedGithub(input.githubUsername, lookup);
  if (!githubProfile.ok) {
    return githubProfile;
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.studentProfile.update({
        where: { userId },
        data: { mobileNumber: input.mobileNumber, universityName: input.collegeName },
      });
      await tx.gitHubAccount.create({
        data: { userId, username: input.githubUsername },
      });
    });
    return { ok: true };
  } catch (error) {
    return savedProfileError(error);
  }
}

export async function completeGeneralProfile(
  userId: string,
  input: GeneralProfileInput,
  lookup: GithubLookup = github,
): Promise<{ ok: true } | { ok: false; formError?: string; fieldErrors?: Record<string, string[]> }> {
  const gate = await studentProfileGate(userId);
  if (gate.category !== "GENERAL") {
    return { ok: false, formError: "This account does not use the General profile." };
  }
  if (gate.complete) {
    return { ok: true };
  }

  const githubProfile = await acceptedGithub(input.githubUsername, lookup);
  if (!githubProfile.ok) {
    return githubProfile;
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.studentProfile.update({
        where: { userId },
        data: { mobileNumber: input.mobileNumber },
      });
      await tx.gitHubAccount.create({
        data: { userId, username: input.githubUsername },
      });
    });
    return { ok: true };
  } catch (error) {
    return savedProfileError(error);
  }
}
