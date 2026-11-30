import { describe, expect, it } from "vitest";

import { PREP_PULL_REQUESTS, prepRaisedInWindow, prepWindow } from "@/lib/superadmin/program-schedule";

describe("pre month prep", () => {
  it("uses the calendar month before a December program", () => {
    const window = prepWindow(new Date("2026-12-01T00:00:00.000Z"));
    expect(window.startsOn).toBe("2026-11-01");
    expect(window.endsOn).toBe("2026-11-30");
    expect(window.rangeLabel).toContain("Nov");
    expect(PREP_PULL_REQUESTS).toBe(1);
  });

  it("crosses the year when the program starts in January", () => {
    const window = prepWindow(new Date("2027-01-15T00:00:00.000Z"));
    expect(window.startsOn).toBe("2026-12-01");
    expect(window.endsOn).toBe("2026-12-31");
  });

  it("accepts a pull request only when it was raised inside that month", () => {
    const window = prepWindow(new Date("2026-12-01T00:00:00.000Z"));
    expect(prepRaisedInWindow("2026-11-15", window)).toBe(true);
    expect(prepRaisedInWindow("2026-11-01", window)).toBe(true);
    expect(prepRaisedInWindow("2026-11-30", window)).toBe(true);
    expect(prepRaisedInWindow("2026-10-31", window)).toBe(false);
    expect(prepRaisedInWindow("2026-12-01", window)).toBe(false);
  });
});
