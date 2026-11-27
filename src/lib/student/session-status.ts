export const SESSION_LENGTH_MS = 60 * 60 * 1000;

export type SessionStatus = "SCHEDULED" | "ONGOING" | "COMPLETED";

/** Scheduled before the start, ongoing for the hour it runs, then completed. */
export function sessionStatus(startsAt: Date, now: Date, lengthMs = SESSION_LENGTH_MS): SessionStatus {
  const start = startsAt.getTime();
  const current = now.getTime();
  if (current < start) {
    return "SCHEDULED";
  }
  if (current < start + lengthMs) {
    return "ONGOING";
  }
  return "COMPLETED";
}

export function sessionStatusLabel(status: SessionStatus): string {
  if (status === "SCHEDULED") {
    return "Scheduled";
  }
  if (status === "ONGOING") {
    return "Ongoing";
  }
  return "Completed";
}
