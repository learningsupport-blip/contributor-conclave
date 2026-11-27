import { describe, expect, it } from "vitest";

import { sessionStatus } from "@/lib/student/session-status";

describe("session status", () => {
  const startsAt = new Date("2026-12-01T04:30:00.000Z");

  it("is scheduled before the start, ongoing during the hour, and completed after", () => {
    expect(sessionStatus(startsAt, new Date("2026-11-27T04:30:00.000Z"))).toBe("SCHEDULED");
    expect(sessionStatus(startsAt, new Date("2026-12-01T04:29:00.000Z"))).toBe("SCHEDULED");
    expect(sessionStatus(startsAt, startsAt)).toBe("ONGOING");
    expect(sessionStatus(startsAt, new Date("2026-12-01T05:29:00.000Z"))).toBe("ONGOING");
    expect(sessionStatus(startsAt, new Date("2026-12-01T05:30:00.000Z"))).toBe("COMPLETED");
  });
});
