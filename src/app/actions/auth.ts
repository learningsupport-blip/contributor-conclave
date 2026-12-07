"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { authenticate, registerMentor, registerStudent } from "@/lib/auth/accounts";
import { sendPasswordResetCode, resetPassword } from "@/lib/auth/password-reset";
import { sendSignupCode, verifySignupCode } from "@/lib/auth/signup-otp";
import { landingPath } from "@/lib/auth/authorization";
import { createSession, revokeCurrentSession } from "@/lib/auth/session";
import { recordObservedRequest } from "@/lib/superadmin/request-log";
import {
  emailSchema,
  loginSchema,
  mentorRegistrationSchema,
  passwordResetSchema,
  studentRegistrationSchema,
  toFieldErrors,
} from "@/lib/auth/validation";

export type AuthFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
  notice?: string;
};

function readForm(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function sendSignupOtpAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { fieldErrors: { email: ["Enter a valid email address."] } };
  }

  const result = await sendSignupCode(parsed.data);
  if (!result.ok) {
    return {
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.formError ? { formError: result.formError } : {}),
    };
  }
  return { notice: "Code sent. It expires in 10 minutes." };
}

export async function verifySignupOtpAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const code = String(formData.get("otp") ?? "").trim();
  if (!email.success) {
    return { fieldErrors: { email: ["Enter a valid email address."] } };
  }
  if (!/^\d{6}$/.test(code)) {
    return { fieldErrors: { otp: ["Enter the 6-digit code from your email."] } };
  }

  const result = await verifySignupCode(email.data, code);
  if (!result.ok) {
    return {
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.formError ? { formError: result.formError } : {}),
    };
  }
  return { notice: "OTP verified." };
}

export async function registerStudentAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = studentRegistrationSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const startedAt = Date.now();
  const result = await registerStudent(parsed.data);

  if (!result.ok) {
    await recordObservedRequest({
      path: "/signup",
      method: "POST",
      startedAt,
      statusCode: result.status,
      user: null,
      actorName: "Unknown",
      actorEmail: parsed.data.email,
      operation: "Registration failed",
      area: "AUTH",
    });
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }

  await createSession(result.user.id);
  await recordObservedRequest({
    path: "/signup",
    method: "POST",
    startedAt,
    statusCode: 200,
    user: result.user,
    operation: "Registered as a student",
    area: "AUTH",
  });
  redirect(await landingPath(result.user));
}

export async function registerMentorAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = mentorRegistrationSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const startedAt = Date.now();
  const result = await registerMentor(parsed.data);

  if (!result.ok) {
    await recordObservedRequest({
      path: "/signup",
      method: "POST",
      startedAt,
      statusCode: result.status,
      user: null,
      actorName: "Unknown",
      actorEmail: parsed.data.email,
      operation: "Registration failed",
      area: "AUTH",
    });
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }

  await recordObservedRequest({
    path: "/signup",
    method: "POST",
    startedAt,
    statusCode: 200,
    user: result.user,
    operation: "Registered as a mentor",
    area: "AUTH",
  });
  return {
    notice: "Account created",
  };
}

export async function sendPasswordResetOtpAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { fieldErrors: { email: ["Enter a valid email address."] } };
  }

  const result = await sendPasswordResetCode(parsed.data);
  if (!result.ok) {
    return {
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.formError ? { formError: result.formError } : {}),
    };
  }
  return { notice: "If an account exists with this email, a code was sent. It expires in 10 minutes." };
}

export async function resetPasswordAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = passwordResetSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const startedAt = Date.now();
  const result = await resetPassword(parsed.data.email, parsed.data.otp, parsed.data.password);
  if (!result.ok) {
    await recordObservedRequest({
      path: "/forgot-password",
      method: "POST",
      startedAt,
      statusCode: 400,
      user: null,
      actorName: "Unknown",
      actorEmail: parsed.data.email,
      operation: "Password reset failed",
      area: "AUTH",
    });
    return {
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.formError ? { formError: result.formError } : {}),
    };
  }

  await recordObservedRequest({
    path: "/forgot-password",
    method: "POST",
    startedAt,
    statusCode: 200,
    user: null,
    actorName: "Unknown",
    actorEmail: parsed.data.email,
    operation: "Password reset",
    area: "AUTH",
  });
  redirect("/login?reset=1");
}

export async function loginAction(
  _state: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const startedAt = Date.now();
  const result = await authenticate(parsed.data.email, parsed.data.password);

  if (!result.ok) {
    await recordObservedRequest({
      path: "/login",
      method: "POST",
      startedAt,
      statusCode: result.status,
      user: null,
      actorName: "Unknown",
      actorEmail: parsed.data.email,
      operation: "Sign-in failed",
      area: "AUTH",
    });
    return { formError: result.formError };
  }

  await createSession(result.user.id);
  await recordObservedRequest({
    path: "/login",
    method: "POST",
    startedAt,
    statusCode: 200,
    user: result.user,
    operation: "Signed in",
    area: "AUTH",
  });
  redirect(await landingPath(result.user));
}

export async function logoutAction() {
  const startedAt = Date.now();
  const user = await revokeCurrentSession();
  revalidatePath("/", "layout");
  after(() =>
    recordObservedRequest({
      path: "/login",
      method: "POST",
      startedAt,
      statusCode: 200,
      user,
      operation: "Signed out",
      area: "AUTH",
    }),
  );
  redirect("/login");
}
