import { Prisma } from "@/generated/prisma/client";

import {
  accountProfileSchema,
  mentorProfileEditSchema,
  profileFieldErrors,
  studentProfileEditSchema,
  type AccountProfileInput,
  type MentorProfileEdit,
  type StudentProfileEdit,
} from "@/lib/account/profile-schema";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";

export type ProfileFailure = {
  ok: false;
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

export type ProfileSuccess = { ok: true };

function uniqueMessage(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return null;
  }
  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target.join(" ") : String(target ?? "");
  if (fields.includes("email")) {
    return "That email is already in use.";
  }
  if (fields.includes("niat")) {
    return "That NIAT ID is already in use.";
  }
  if (fields.includes("employee")) {
    return "That employee ID is already in use.";
  }
  if (fields.includes("username")) {
    return "That GitHub username is already in use.";
  }
  return "Those details are already in use.";
}

async function saveIdentity(userId: string, input: AccountProfileInput, extra: (tx: Prisma.TransactionClient) => Promise<void>) {
  try {
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { firstName: input.firstName, lastName: input.lastName, email: input.email },
      });
      await extra(tx);
    });
    return { ok: true as const };
  } catch (error) {
    const message = uniqueMessage(error);
    if (message) {
      return { ok: false as const, formError: message };
    }
    logError("profile.update_failed", { userId });
    return { ok: false as const, formError: "The profile could not be updated. Try again." };
  }
}

async function saveGithub(tx: Prisma.TransactionClient, userId: string, username: string | null) {
  if (!username) {
    await tx.gitHubAccount.deleteMany({ where: { userId } });
    return;
  }
  await tx.gitHubAccount.upsert({
    where: { userId },
    update: { username },
    create: { userId, username },
  });
}

export async function updateOwnProfile(userId: string, input: Record<string, FormDataEntryValue | null>): Promise<ProfileSuccess | ProfileFailure> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, studentProfile: { select: { id: true } }, mentorProfile: { select: { id: true } } },
  });
  if (!user) {
    return { ok: false, formError: "This account could not be updated." };
  }

  const values = {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    niatId: input.niatId,
    universityName: input.universityName,
    batch: input.batch,
    mobileNumber: input.mobileNumber,
    githubUsername: input.githubUsername,
    employeeId: input.employeeId,
  };

  if (user.role === "STUDENT") {
    if (!user.studentProfile) {
      return { ok: false, formError: "This account has no student profile." };
    }
    const parsed = studentProfileEditSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, fieldErrors: profileFieldErrors(parsed.error) };
    }
    return saveStudent(userId, parsed.data);
  }

  if (user.role === "MENTOR") {
    if (!user.mentorProfile) {
      return { ok: false, formError: "This account has no mentor profile." };
    }
    const parsed = mentorProfileEditSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, fieldErrors: profileFieldErrors(parsed.error) };
    }
    return saveMentor(userId, parsed.data);
  }

  const parsed = accountProfileSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, fieldErrors: profileFieldErrors(parsed.error) };
  }
  return saveIdentity(userId, parsed.data, async () => {});
}

async function saveStudent(userId: string, input: StudentProfileEdit) {
  return saveIdentity(userId, input, async (tx) => {
    await tx.studentProfile.update({
      where: { userId },
      data: {
        niatId: input.niatId,
        universityName: input.universityName,
        batch: input.batch,
        mobileNumber: input.mobileNumber,
      },
    });
    await saveGithub(tx, userId, input.githubUsername);
  });
}

async function saveMentor(userId: string, input: MentorProfileEdit) {
  return saveIdentity(userId, input, async (tx) => {
    await tx.mentorProfile.update({
      where: { userId },
      data: { employeeId: input.employeeId, mobileNumber: input.mobileNumber },
    });
    await saveGithub(tx, userId, input.githubUsername);
  });
}
