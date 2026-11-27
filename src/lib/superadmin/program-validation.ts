import { z } from "zod";

import { PROGRAM_MONTH_LIMIT, parseIsoDate, schedulesForRange } from "@/lib/superadmin/program-schedule";

export { PROGRAM_MONTH_LIMIT };
export const PROGRAM_WEEK_LIMIT = 5;
export const PROGRAM_ITEM_LIMIT = 12;

const nameSchema = z
  .string()
  .trim()
  .min(1, { error: "Enter a name." })
  .max(80, { error: "Use 80 characters or fewer." });

export const programSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: "Enter a program name." })
      .max(80, { error: "Program name must be 80 characters or fewer." }),
    productIds: z
      .array(z.uuid({ error: "Choose a product from Product Management." }))
      .min(1, { error: "Choose at least one product." })
      .max(20, { error: "Choose 20 products or fewer." }),
    startsOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose a start date." }),
    endsOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose an end date." }),
    organisationIds: z
      .array(z.uuid({ error: "Choose an organisation approved in Resource Management." }))
      .max(40, { error: "Choose 40 organisations or fewer." })
      .optional(),
  })
  .superRefine((value, context) => {
    const start = parseIsoDate(value.startsOn);
    const end = parseIsoDate(value.endsOn);
    if (!start) {
      context.addIssue({ code: "custom", path: ["startsOn"], message: "Choose a start date." });
    }
    if (!end) {
      context.addIssue({ code: "custom", path: ["endsOn"], message: "Choose an end date." });
    }
    if (start && end) {
      const range = schedulesForRange(start, end);
      if (!range.ok) {
        context.addIssue({ code: "custom", path: ["endsOn"], message: range.message });
      }
    }
  })
  .transform((value) => ({
    name: value.name,
    productIds: [...new Set(value.productIds)],
    startsOn: parseIsoDate(value.startsOn) ?? new Date(0),
    endsOn: parseIsoDate(value.endsOn) ?? new Date(0),
    organisationIds: [...new Set(value.organisationIds ?? [])],
  }));

export type ProgramInput = z.infer<typeof programSchema>;

export const timelineItemSchema = z
  .object({
    programId: z.uuid({ error: "Choose a program." }),
    monthId: z.string().trim().optional(),
    weekId: z.string().trim().optional(),
    name: nameSchema,
  })
  .superRefine((value, context) => {
    const monthId = value.monthId ?? "";
    const weekId = value.weekId ?? "";
    if ((monthId === "") === (weekId === "")) {
      context.addIssue({
        code: "custom",
        path: ["monthId"],
        message: "Choose a month or a week.",
      });
      return;
    }
    if (monthId && !z.uuid().safeParse(monthId).success) {
      context.addIssue({ code: "custom", path: ["monthId"], message: "Choose a month." });
    }
    if (weekId && !z.uuid().safeParse(weekId).success) {
      context.addIssue({ code: "custom", path: ["weekId"], message: "Choose a week." });
    }
  })
  .transform((value) => ({
    programId: value.programId,
    monthId: value.monthId ? value.monthId : undefined,
    weekId: value.weekId ? value.weekId : undefined,
    name: value.name,
  }));

export type TimelineItemInput = z.infer<typeof timelineItemSchema>;

const pullRequestCount = z.coerce
  .number({ error: "Enter a number of pull requests." })
  .int({ error: "Enter a whole number of pull requests." })
  .min(1, { error: "Enter at least 1 pull request." })
  .max(100, { error: "Enter 100 pull requests or fewer." });

export const sprintDesignSchema = z
  .object({
    sprintName: nameSchema,
    monthlyPullRequests: pullRequestCount,
    weeklyPullRequests: pullRequestCount,
    mentorMonthlyPullRequests: pullRequestCount,
    mentorWeeklyPullRequests: pullRequestCount,
  })
  .superRefine((value, context) => {
    if (value.weeklyPullRequests > value.monthlyPullRequests) {
      context.addIssue({
        code: "custom",
        path: ["weeklyPullRequests"],
        message: "The weekly number cannot be higher than the number for the sprint.",
      });
    }
    if (value.mentorWeeklyPullRequests > value.mentorMonthlyPullRequests) {
      context.addIssue({
        code: "custom",
        path: ["mentorWeeklyPullRequests"],
        message: "The weekly number cannot be higher than the number for the sprint.",
      });
    }
  });
