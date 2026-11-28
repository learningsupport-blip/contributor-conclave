import { createHash, randomBytes } from "node:crypto";

import { cookies } from "next/headers";
import { cache } from "react";

import { db } from "@/lib/db";
import {
  SESSION_COOKIE,
  clearedSessionCookieOptions,
  sessionCookieOptions,
} from "@/lib/auth/cookie";
import { publicUserSelect, type PublicUser } from "@/lib/auth/types";

function newSessionToken() {
  return randomBytes(32).toString("base64url");
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const sessionSelect = {
  id: true,
  expiresAt: true,
  user: {
    select: {
      ...publicUserSelect,
      deactivatedAt: true,
      mentorProfile: { select: { approvalStatus: true } },
      applicationRole: { select: { screens: true } },
    },
  },
} as const;

type SessionRecord = NonNullable<Awaited<ReturnType<typeof readSession>>>;

async function readSession(token: string) {
  return db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: sessionSelect,
  });
}

function sessionRejected(session: SessionRecord, now = new Date()) {
  const mentorBlocked =
    session.user.role === "MENTOR" && session.user.mentorProfile?.approvalStatus !== "APPROVED";
  return session.expiresAt <= now || Boolean(session.user.deactivatedAt) || mentorBlocked;
}

function toPublicUser(session: SessionRecord): PublicUser {
  return {
    id: session.user.id,
    role: session.user.role,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    email: session.user.email,
    screens: session.user.role === "SUPERADMIN" ? null : (session.user.applicationRole?.screens ?? null),
  };
}

async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", clearedSessionCookieOptions());
}

export async function createSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + sessionCookieOptions().maxAge * 1000);

  await db.$transaction(async (tx) => {
    if (previous) {
      await tx.session.deleteMany({ where: { tokenHash: hashSessionToken(previous) } });
    }
    await tx.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
    await tx.session.create({
      data: {
        userId,
        tokenHash: hashSessionToken(token),
        expiresAt,
      },
    });
  });

  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await readSession(token);
  if (!session || sessionRejected(session)) {
    return null;
  }

  return toPublicUser(session);
});

export async function hasSessionCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return Boolean(token);
}

export async function revokeCurrentSession(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  let actor: PublicUser | null = null;

  if (token) {
    const session = await readSession(token);
    if (session) {
      actor = toPublicUser(session);
      await db.session.deleteMany({ where: { id: session.id } });
    }
  }

  await clearSessionCookie();
  return actor;
}

export async function destroySession(): Promise<void> {
  await revokeCurrentSession();
}

export async function clearStaleSession(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await readSession(token);
  if (!session || sessionRejected(session)) {
    if (session) {
      await db.session.deleteMany({ where: { id: session.id } });
    }
    await clearSessionCookie();
    return null;
  }

  return toPublicUser(session);
}
