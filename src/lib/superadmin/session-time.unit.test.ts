import { describe, expect, it } from "vitest";

import { formatSessionCardLabel, formatSessionInput, formatSessionLabel, parseSessionTime } from "@/lib/superadmin/session-time";

describe("session time", () => {
  it("stores an India local time and shows it back the same way", () => {
    const parsed = parseSessionTime("2026-11-06T20:00");
    expect(parsed?.toISOString()).toBe("2026-11-06T14:30:00.000Z");
    if (!parsed) {
      return;
    }
    expect(formatSessionInput(parsed)).toBe("2026-11-06T20:00");
    expect(formatSessionLabel(parsed)).toContain("6 Nov 2026");
    expect(formatSessionCardLabel(parsed)).toBe("06 Nov. 2026 at 8:00 PM");
    expect(parseSessionTime("not-a-time")).toBeNull();
  });
});
