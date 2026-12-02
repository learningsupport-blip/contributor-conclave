import { z } from "zod";

import {
  emailSchema,
  githubUsernameSchema,
  mobileNumberSchema,
  nameSchema,
  toFieldErrors,
} from "@/lib/auth/validation";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be ${max} characters or fewer.` })
    .transform((value) => (value.length === 0 ? null : value));

const optionalMobile = z.string().trim().transform((value, context) => {
  if (value.length === 0) {
    return null;
  }
  const parsed = mobileNumberSchema.safeParse(value);
  if (!parsed.success) {
    context.addIssue({ code: "custom", message: parsed.error.issues[0]?.message ?? "Enter a 10-digit mobile number." });
    return z.NEVER;
  }
  return parsed.data;
});

const optionalGithub = z.string().trim().transform((value, context) => {
  if (value.length === 0) {
    return null;
  }
  const parsed = githubUsernameSchema.safeParse(value);
  if (!parsed.success) {
    context.addIssue({ code: "custom", message: parsed.error.issues[0]?.message ?? "Enter a valid GitHub username." });
    return z.NEVER;
  }
  return parsed.data;
});

const accountFields = {
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
};

export const accountProfileSchema = z.object(accountFields);

export const studentProfileEditSchema = z.object({
  ...accountFields,
  niatId: optionalText(64, "NIAT ID"),
  universityName: optionalText(160, "University name"),
  batch: optionalText(120, "Batch"),
  mobileNumber: optionalMobile,
  githubUsername: optionalGithub,
});

export const mentorProfileEditSchema = z.object({
  ...accountFields,
  employeeId: z
    .string()
    .trim()
    .min(1, { error: "Enter an employee ID." })
    .max(64, { error: "Employee ID must be 64 characters or fewer." }),
  mobileNumber: mobileNumberSchema,
  githubUsername: optionalGithub,
});

export type AccountProfileInput = z.infer<typeof accountProfileSchema>;
export type StudentProfileEdit = z.infer<typeof studentProfileEditSchema>;
export type MentorProfileEdit = z.infer<typeof mentorProfileEditSchema>;

export function profileFieldErrors(error: z.ZodError): Record<string, string[]> {
  return toFieldErrors(error);
}
