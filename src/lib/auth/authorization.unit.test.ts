import { describe, expect, it } from "vitest";

import { homeForRole } from "@/lib/auth/authorization";
import { clearedSessionCookieOptions, sessionCookieOptions } from "@/lib/auth/cookie";

describe("authorization helpers", () => {
  it("sends each role to its own workspace", () => {
    expect(homeForRole("STUDENT")).toBe("/student/overview");
    expect(homeForRole("MENTOR")).toBe("/mentor");
    expect(homeForRole("ADMIN")).toBe("/admin");
    expect(homeForRole("SUPERADMIN")).toBe("/superadmin");
  });

  it("keeps the session cookie HttpOnly and marks it secure only in production", () => {
    expect(sessionCookieOptions("production")).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    expect(sessionCookieOptions("development").secure).toBe(false);
    expect(sessionCookieOptions("test").secure).toBe(false);
  });

  it("clears the session cookie with the same path and secure flag", () => {
    expect(clearedSessionCookieOptions("production")).toEqual({
      ...sessionCookieOptions("production"),
      maxAge: 0,
    });
    expect(clearedSessionCookieOptions("development").secure).toBe(false);
    expect(clearedSessionCookieOptions("development").path).toBe("/");
  });
});
