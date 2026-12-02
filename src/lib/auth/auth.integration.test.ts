import { createHash, randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as currentSession } from "@/app/api/auth/session/route";
import { db } from "@/lib/db";
import {
  requireAdmin,
  requireAuth,
  requireMentor,
  requireStudent,
} from "@/lib/auth/authorization";
import { SESSION_COOKIE, clearedSessionCookieOptions, sessionCookieOptions } from "@/lib/auth/cookie";
import { clearStaleSession } from "@/lib/auth/session";
import { resetAuthThrottle } from "@/lib/auth/throttle";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/errors";
import { signupCodeHash } from "@/lib/auth/signup-code";
import { verifySignupCode } from "@/lib/auth/signup-otp";
import { TEST_SIGNUP_CODE } from "@/test/constants";
import { insertUser } from "@/test/fixtures";

const cookieStore = vi.hoisted(() => {
  return new Map<string, { value: string; options?: Record<string, unknown> }>();
});

const clearedCookies = vi.hoisted(() => {
  return [] as { name: string; options?: Record<string, unknown> }[];
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const entry = cookieStore.get(name);
      return entry ? { name, value: entry.value } : undefined;
    },
    set(name: string, value: string, options?: Record<string, unknown>) {
      if (options?.maxAge === 0) {
        cookieStore.delete(name);
        clearedCookies.push({ name, options });
        return;
      }
      cookieStore.set(name, { value, options });
    },
    delete(name: string) {
      cookieStore.delete(name);
    },
  }),
}));

const password = "Sup3r-secret!";
let niatProductId = "";
let generalProductId = "";

function uniqueId() {
  return randomUUID().slice(0, 8);
}

async function issueSignupCode(email: string) {
  const codeHash = signupCodeHash(email.toLowerCase(), TEST_SIGNUP_CODE);
  if (!codeHash) {
    throw new Error("OTP_PEPPER is not set for the integration tests.");
  }
  await db.signupEmailCode.create({
    data: {
      email: email.toLowerCase(),
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
}

async function studentPayload(id = uniqueId()) {
  const email = `student-${id}@auth-test.example`;
  await issueSignupCode(email);
  return {
    role: "STUDENT",
    firstName: "Ada",
    lastName: "Lovelace",
    email,
    otp: TEST_SIGNUP_CODE,
    associated: "yes",
    productId: niatProductId,
    password,
    confirmPassword: password,
  };
}

function mentorPayload(id = uniqueId()) {
  return {
    role: "MENTOR",
    firstName: "Grace",
    lastName: "Hopper",
    email: `mentor-${id}@auth-test.example`,
    employeeId: `emp-${id}`,
    githubUsername: `mentor-${id}`,
    password,
    confirmPassword: password,
  };
}

function post(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  cookieStore.clear();
  clearedCookies.length = 0;
  resetAuthThrottle();
  const owner = await insertUser({
    role: "SUPERADMIN",
    email: `catalog-${uniqueId()}@auth-test.example`,
    firstName: "Catalog",
    lastName: "Owner",
  });
  const suffix = uniqueId();
  const general = await db.product.create({
    data: { name: `General ${suffix}`, category: "GENERAL", createdById: owner.id },
  });
  const niat = await db.product.create({
    data: { name: `NIAT ${suffix}`, category: "NIAT", createdById: owner.id },
  });
  generalProductId = general.id;
  niatProductId = niat.id;
});

afterEach(async () => {
  const users = await db.user.findMany({
    where: { email: { endsWith: "@auth-test.example" } },
    select: { id: true },
  });
  const userIds = users.map((user) => user.id);
  if (userIds.length > 0) {
    await db.studentProfile.updateMany({
      where: { product: { createdById: { in: userIds } } },
      data: { productId: null },
    });
    await db.product.deleteMany({ where: { createdById: { in: userIds } } });
  }
  await db.signupEmailCode.deleteMany({
    where: { email: { endsWith: "@auth-test.example" } },
  });
  await db.user.deleteMany({
    where: { email: { endsWith: "@auth-test.example" } },
  });
});

describe("registration", () => {
  it("creates a student and stores only a password hash", async () => {
    const payload = await studentPayload();
    const response = await register(post("http://localhost/api/auth/register", payload));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.user.role).toBe("STUDENT");
    expect(body.user.email).toBe(payload.email);
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    expect(JSON.stringify(body)).not.toContain(password);

    const saved = await db.user.findUniqueOrThrow({
      where: { email: payload.email },
    });
    expect(saved.passwordHash).not.toBe(password);
    expect(saved.passwordHash.startsWith("$argon2id$")).toBe(true);

    const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: saved.id } });
    expect(profile.productId).toBe(niatProductId);
    expect(profile.niatId).toBeNull();
    await expect(db.gitHubAccount.findUnique({ where: { userId: saved.id } })).resolves.toBeNull();

    const cookie = cookieStore.get(SESSION_COOKIE);
    expect(cookie?.options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    const session = await db.session.findFirstOrThrow({
      where: { userId: saved.id },
    });
    expect(session.tokenHash).not.toBe(cookie?.value);
  });

  it("checks a sign-up code without using it, then registration uses it", async () => {
    const payload = await studentPayload("checked");
    const verified = await verifySignupCode(payload.email, payload.otp);
    expect(verified.ok).toBe(true);

    const response = await register(post("http://localhost/api/auth/register", payload));
    expect(response.status).toBe(201);
  });

  it("creates a mentor account that stays signed out until approved", async () => {
    const payload = mentorPayload();
    const response = await register(post("http://localhost/api/auth/register", payload));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.pendingApproval).toBe(true);
    expect(body.user).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain(password);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);

    const profile = await db.mentorProfile.findFirstOrThrow({
      where: { user: { email: payload.email } },
    });
    expect(profile.approvalStatus).toBe("PENDING");

    const denied = await login(
      post("http://localhost/api/auth/login", { email: payload.email, password }),
    );
    expect(denied.status).toBe(403);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);

    await db.mentorProfile.update({
      where: { id: profile.id },
      data: { approvalStatus: "APPROVED" },
    });
    const allowed = await login(
      post("http://localhost/api/auth/login", { email: payload.email, password }),
    );
    expect(allowed.status).toBe(200);
    expect((await allowed.json()).user.role).toBe("MENTOR");
  });

  it("rejects admin registration from the browser", async () => {
    const payload = { ...(await studentPayload()), role: "ADMIN" };
    const response = await register(post("http://localhost/api/auth/register", payload));

    expect(response.status).toBe(400);
    await expect(db.user.count({ where: { email: payload.email } })).resolves.toBe(0);
  });

  it("rejects duplicate email, employee ID, and GitHub username", async () => {
    const first = await studentPayload("dup");
    expect((await register(post("http://localhost/api/auth/register", first))).status).toBe(201);
    await issueSignupCode(first.email);

    const sameEmail = await register(
      post("http://localhost/api/auth/register", {
        ...(await studentPayload("other")),
        email: first.email.toUpperCase(),
      }),
    );
    expect(sameEmail.status).toBe(409);
    expect((await sameEmail.json()).fieldErrors.email[0]).toMatch(/email/i);

    const mentor = mentorPayload("mentor-dup");
    expect((await register(post("http://localhost/api/auth/register", mentor))).status).toBe(201);
    const sameEmployee = await register(
      post("http://localhost/api/auth/register", {
        ...mentorPayload("mentor-other"),
        employeeId: mentor.employeeId,
      }),
    );
    expect(sameEmployee.status).toBe(409);

    const sameGithub = await register(
      post("http://localhost/api/auth/register", {
        ...mentorPayload("gh"),
        githubUsername: mentor.githubUsername.toUpperCase(),
      }),
    );
    expect(sameGithub.status).toBe(409);
  });

  it("links a student who answers no to the General product", async () => {
    const payload = { ...(await studentPayload("general")), associated: "no", productId: niatProductId };
    const response = await register(post("http://localhost/api/auth/register", payload));
    expect(response.status).toBe(201);

    const saved = await db.user.findUniqueOrThrow({ where: { email: payload.email } });
    const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: saved.id } });
    expect(profile.productId).toBe(generalProductId);
  });

  it("rejects mismatched passwords", async () => {
    const response = await register(
      post("http://localhost/api/auth/register", {
        ...(await studentPayload()),
        confirmPassword: "Different-1!",
      }),
    );

    expect(response.status).toBe(400);
  });
});

describe("login, logout, and session", () => {
  it("logs in with valid credentials and rejects invalid ones", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));
    cookieStore.clear();

    const wrong = await login(
      post("http://localhost/api/auth/login", {
        email: payload.email,
        password: "Wrong-password-1!",
      }),
    );
    const unknown = await login(
      post("http://localhost/api/auth/login", {
        email: "missing@auth-test.example",
        password,
      }),
    );

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect((await wrong.json()).error).toBe((await unknown.json()).error);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);

    const success = await login(
      post("http://localhost/api/auth/login", {
        email: payload.email,
        password,
      }),
    );
    const body = await success.json();

    expect(success.status).toBe(200);
    expect(body.user.role).toBe("STUDENT");
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });

  it("returns the current user and clears it on logout", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));

    const session = await currentSession();
    const sessionBody = await session.json();
    expect(session.status).toBe(200);
    expect(sessionBody.user.email).toBe(payload.email);
    expect(sessionBody.user.role).toBe("STUDENT");
    expect(JSON.stringify(sessionBody)).not.toContain("passwordHash");

    const loggedOut = await logout();
    expect(loggedOut.status).toBe(200);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);
    expect(clearedCookies.at(-1)?.options).toMatchObject({
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
    });

    const afterLogout = await currentSession();
    expect(afterLogout.status).toBe(401);
    await expect(db.session.count({ where: { user: { email: payload.email } } })).resolves.toBe(0);
  });

  it("replaces this browser's previous session on the next login", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));
    const first = await db.session.findFirstOrThrow({ where: { user: { email: payload.email } } });

    const again = await login(post("http://localhost/api/auth/login", { email: payload.email, password }));
    expect(again.status).toBe(200);

    const sessions = await db.session.findMany({ where: { user: { email: payload.email } } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.tokenHash).not.toBe(first.tokenHash);
  });

  it("leaves another browser's session in place when this one signs out", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));
    const firstToken = cookieStore.get(SESSION_COOKIE)?.value;
    expect(firstToken).toBeTruthy();
    cookieStore.delete(SESSION_COOKIE);

    await login(post("http://localhost/api/auth/login", { email: payload.email, password }));
    const secondToken = cookieStore.get(SESSION_COOKIE)?.value;
    expect(secondToken).toBeTruthy();
    expect(await db.session.count({ where: { user: { email: payload.email } } })).toBe(2);

    cookieStore.set(SESSION_COOKIE, { value: firstToken ?? "" });
    const loggedOut = await logout();
    expect(loggedOut.status).toBe(200);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);

    const remaining = await db.session.findMany({ where: { user: { email: payload.email } } });
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.tokenHash).toBe(createHash("sha256").update(secondToken ?? "").digest("hex"));
  });

  it("drops a cookie whose session row is already gone", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));
    await db.session.deleteMany({ where: { user: { email: payload.email } } });

    const stale = await currentSession();
    expect(stale.status).toBe(401);
    expect(cookieStore.has(SESSION_COOKIE)).toBe(true);

    await expect(clearStaleSession()).resolves.toBeNull();
    expect(cookieStore.has(SESSION_COOKIE)).toBe(false);
    expect(clearedCookies.at(-1)?.options).toEqual(clearedSessionCookieOptions());
  });

  it("rejects a request with no session", async () => {
    const response = await currentSession();
    expect(response.status).toBe(401);
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

describe("role authorization", () => {
  it("uses the database role and ignores a client-supplied role", async () => {
    const payload = await studentPayload();
    await register(post("http://localhost/api/auth/register", payload));

    const session = await currentSession();
    const url = new URL("http://localhost/api/auth/session?role=ADMIN");
    expect(url.searchParams.get("role")).toBe("ADMIN");
    expect((await session.json()).user.role).toBe("STUDENT");

    await expect(requireStudent()).resolves.toMatchObject({ role: "STUDENT" });
    await expect(requireMentor()).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows a mentor only through requireMentor", async () => {
    const payload = mentorPayload();
    await register(post("http://localhost/api/auth/register", payload));
    await db.mentorProfile.updateMany({
      where: { user: { email: payload.email } },
      data: { approvalStatus: "APPROVED" },
    });
    await login(post("http://localhost/api/auth/login", { email: payload.email, password }));

    await expect(requireMentor()).resolves.toMatchObject({ role: "MENTOR" });
    await expect(requireStudent()).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("session cookie", () => {
  it("is HttpOnly, SameSite lax, and secure in production", () => {
    expect(sessionCookieOptions("production")).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    expect(sessionCookieOptions("development").secure).toBe(false);
  });
});
