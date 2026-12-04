import { describe, expect, it } from "vitest";

import { directoryMatches } from "@/lib/superadmin/directory-search";

describe("directory search", () => {
  it("matches a name, email, or university and ignores surrounding spaces", () => {
    const values = ["Samanvay Kumar", "debashisnayak78@gmail.com", "NIAT Hyderabad"];
    expect(directoryMatches("  samanvay ", values)).toBe(true);
    expect(directoryMatches("hyderabad", values)).toBe(true);
    expect(directoryMatches("missing", values)).toBe(false);
    expect(directoryMatches("   ", values)).toBe(true);
  });
});