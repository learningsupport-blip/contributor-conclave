import { describe, expect, it } from "vitest";

import { activityPage } from "@/lib/student/activity-page";

describe("activity page", () => {
  const events = ["a", "b", "c", "d", "e", "f", "g"];

  it("shows at most five activities on a page", () => {
    expect(activityPage(events, 1)).toEqual({
      page: 1,
      pages: 2,
      total: 7,
      items: ["a", "b", "c", "d", "e"],
    });
  });

  it("returns the remaining activities on the next page", () => {
    expect(activityPage(events, 2).items).toEqual(["f", "g"]);
  });

  it("keeps a short list on one page", () => {
    expect(activityPage(events.slice(0, 5), 1).pages).toBe(1);
    expect(activityPage([], 1)).toEqual({ page: 1, pages: 1, total: 0, items: [] });
  });

  it("shows four items when a page of four is requested", () => {
    expect(activityPage(events, 1, 4)).toEqual({
      page: 1,
      pages: 2,
      total: 7,
      items: ["a", "b", "c", "d"],
    });
    expect(activityPage(events, 2, 4).items).toEqual(["e", "f", "g"]);
  });

  it("stays on a real page when the requested page is outside the list", () => {
    expect(activityPage(events, 0).page).toBe(1);
    expect(activityPage(events, 9).page).toBe(2);
  });
});
