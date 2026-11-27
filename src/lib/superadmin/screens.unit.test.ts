import { describe, expect, it } from "vitest";

import { expandGrantedScreens, firstScreenHref, grantsScreen, isApplicationScreen } from "@/lib/superadmin/screens";

describe("NIAT campus screen", () => {
  it("keeps university and batch access on the combined screen", () => {
    expect(isApplicationScreen("campus")).toBe(true);
    expect(grantsScreen(["universities"], "campus")).toBe(true);
    expect(grantsScreen(["batches"], "campus")).toBe(true);
    expect(grantsScreen(["students"], "campus")).toBe(false);
    expect(expandGrantedScreens(["batches", "students"]).has("campus")).toBe(true);
    expect(firstScreenHref(["universities"])).toBe("/superadmin/campus");
  });
});
