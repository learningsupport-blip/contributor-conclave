import { describe, expect, it } from "vitest";

import { missingPasswordRules, passwordMatchStatus } from "@/lib/auth/password-match";
import { githubUsernameSchema, loginSchema, mentorRegistrationSchema, mobileNumberSchema, passwordSchema, studentRegistrationSchema } from "@/lib/auth/validation";

const student = {
  firstName: "Sita",
  lastName: "Student",
  email: "Sita@Example.test",
  otp: "123456",
  associated: "yes",
  productId: "00000000-0000-4000-8000-000000000101",
  password: "Test-password-1",
  confirmPassword: "Test-password-1",
};

describe("registration and login validation", () => {
  it("requires a letter, number, and special character in a password", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("longpassword").success).toBe(false);
    expect(passwordSchema.safeParse("longpassword1").success).toBe(false);
    expect(passwordSchema.safeParse("Test-password-1").success).toBe(true);
  });

  it("lists every password rule that is still missing", () => {
    expect(missingPasswordRules("password")).toEqual([
      "Contain at least one number.",
      "Contain at least one special character.",
    ]);
    expect(missingPasswordRules("")).toEqual([
      "Be at least 8 characters long.",
      "Contain at least one letter.",
      "Contain at least one number.",
      "Contain at least one special character.",
    ]);
    expect(missingPasswordRules("Test-password-1")).toEqual([]);
  });

  it("reports whether a confirmation matches the password", () => {
    expect(passwordMatchStatus("", "")).toBe("idle");
    expect(passwordMatchStatus("Test-password-1", "")).toBe("idle");
    expect(passwordMatchStatus("Test-password-1", "Test-password-2")).toBe("mismatch");
    expect(passwordMatchStatus("Test-password-1", "Test-password-1")).toBe("match");
  });

  it("asks for a NIAT or Non NIAT product only when the student is associated", () => {
    const parsed = studentRegistrationSchema.safeParse(student);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("sita@example.test");
      expect(parsed.data.productId).toBe(student.productId);
    }

    const declined = studentRegistrationSchema.safeParse({ ...student, associated: "no", productId: student.productId });
    expect(declined.success).toBe(true);
    if (declined.success) {
      expect(declined.data.productId).toBeUndefined();
    }

    expect(studentRegistrationSchema.safeParse({ ...student, otp: "12" }).success).toBe(false);
    const mentor = mentorRegistrationSchema.safeParse({
      firstName: "Grace",
      lastName: "Hopper",
      email: "Grace@Example.test",
      otp: "123456",
      password: "Test-password-1",
      confirmPassword: "Test-password-1",
    });
    expect(mentor.success).toBe(true);
    if (mentor.success) {
      expect(mentor.data.email).toBe("grace@example.test");
    }
    expect(mentorRegistrationSchema.safeParse({ ...student, otp: "12" }).success).toBe(false);
    expect(studentRegistrationSchema.safeParse({ ...student, associated: "yes", productId: "" }).success).toBe(false);
    expect(studentRegistrationSchema.safeParse({ ...student, associated: "" }).success).toBe(false);
    expect(githubUsernameSchema.safeParse("Sita-Student").data).toBe("sita-student");

    const mismatch = studentRegistrationSchema.safeParse({
      ...student,
      confirmPassword: "Other-password-1",
    });
    expect(mismatch.success).toBe(false);
  });

  it("stores an Indian mobile number in international form", () => {
    for (const entry of ["9876543210", "+91 98765 43210", "919876543210", "09876543210"]) {
      const parsed = mobileNumberSchema.safeParse(entry);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data).toBe("+919876543210");
      }
    }

    expect(mobileNumberSchema.safeParse("").success).toBe(false);
    expect(mobileNumberSchema.safeParse("12345").success).toBe(false);
    expect(mobileNumberSchema.safeParse("5876543210").success).toBe(false);
  });

  it("rejects an empty login password", () => {
    expect(loginSchema.safeParse({ email: "sita@example.test", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
  });
});
