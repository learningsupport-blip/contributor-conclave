import { describe, expect, it } from "vitest";

import { enrollmentCsv } from "@/lib/superadmin/enrollment-export";

describe("enrollment csv", () => {
  it("writes the student columns and keeps commas, quotes, and phone numbers as text", () => {
    const csv = enrollmentCsv([
      {
        name: 'Nakul, "N."',
        niatId: "NIAT-1",
        phone: "+919800000000",
        email: "nakul@example.com",
        primaryOrganisation: "AOSSIE",
        secondaryOrganisation: "FOSSASIA",
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Name,NIAT ID,Phone number,Email,Primary organisation,Secondary organisation");
    expect(csv).toContain('"Nakul, ""N."""');
    expect(csv).toContain("'+919800000000");
    expect(csv).toContain("nakul@example.com,AOSSIE,FOSSASIA");
  });
});
