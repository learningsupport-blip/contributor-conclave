import { z } from "zod";

import { githubUsernameSchema } from "@/lib/auth/validation";
import { indiaMobileSchema } from "@/lib/student/profile-completion-validation";

export const mentorProfileCompletionSchema = z.object({
  employeeId: z
    .string()
    .trim()
    .min(1, { error: "Enter an employee ID." })
    .max(64, { error: "Employee ID must be 64 characters or fewer." }),
  githubUsername: githubUsernameSchema,
  mobileNumber: indiaMobileSchema,
});

export type MentorProfileCompletionInput = z.infer<typeof mentorProfileCompletionSchema>;
