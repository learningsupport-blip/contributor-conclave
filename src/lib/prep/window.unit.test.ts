import { describe, expect, it } from "vitest";

import { PREP_PULL_REQUESTS, prepRaisedInWindow, prepWindow } from "@/lib/superadmin/program-schedule";

describe("pre month prep", () => {
  it("ends the day before a December program starts", () => {
    const window = prepWindow(new Date("2026-12-01T00:00:00.000Z"));
    expect(window.endsOn).toBe("2026-11-30");
    expect(window.rangeLabel).toBe("Till 30 Nov 2026");
    expect(PREP_PULL_REQUESTS).toBe(1);
  });

  it("crosses the year when the program starts in January", () => {
    const window = prepWindow(new Date("2027-01-15T00:00:00.000Z"));
    expect(window.endsOn).toBe("2026-12-31");
    expect(window.rangeLabel).toBe("Till 31 Dec 2026");
  });

  it("accepts any pull request raised on or before the last day", () => {
    const window = prepWindow(new Date("2026-12-01T00:00:00.000Z"));
    expect(prepRaisedInWindow("2026-11-15", window)).toBe(true);
    expect(prepRaisedInWindow("2026-11-30", window)).toBe(true);
    expect(prepRaisedInWindow("2026-10-31", window)).toBe(true);
    expect(prepRaisedInWindow("2025-01-05", window)).toBe(true);
    expect(prepRaisedInWindow("2026-12-01", window)).toBe(false);
  });
});
