import { z } from "zod";

import { githubUsernameSchema } from "@/lib/auth/validation";

function mobileSchema(prefix: "+91" | "+92") {
  return z
    .string()
    .trim()
    .regex(/^\d{10}$/, { error: "Enter a 10-digit mobile number." })
    .transform((digits) => `${prefix}${digits}`);
}

export const portalMobileSchema = mobileSchema("+92");
export const indiaMobileSchema = mobileSchema("+91");

export const profileCompletionSchema = z.object({
  mobileNumber: portalMobileSchema,
  universityId: z.uuid({ error: "Choose a NIAT campus." }),
  batchId: z.uuid({ error: "Choose a batch." }),
  niatId: z
    .string()
    .trim()
    .min(1, { error: "Enter a NIAT ID." })
    .max(64, { error: "NIAT ID must be 64 characters or fewer." }),
  githubUsername: githubUsernameSchema,
});

export type ProfileCompletionInput = z.infer<typeof profileCompletionSchema>;

export const nonNiatProfileSchema = z.object({
  mobileNumber: indiaMobileSchema,
  collegeName: z
    .string()
    .trim()
    .min(1, { error: "Enter a college name." })
    .max(160, { error: "College name must be 160 characters or fewer." }),
  githubUsername: githubUsernameSchema,
});

export type NonNiatProfileInput = z.infer<typeof nonNiatProfileSchema>;

export const generalProfileSchema = z.object({
  mobileNumber: indiaMobileSchema,
  githubUsername: githubUsernameSchema,
});

export type GeneralProfileInput = z.infer<typeof generalProfileSchema>;
