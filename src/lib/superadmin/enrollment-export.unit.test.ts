import { describe, expect, it } from "vitest";

import { enrollmentCsv } from "@/lib/superadmin/enrollment-export";

describe("enrollment csv", () => {
  it("writes the student columns and keeps commas, quotes, and phone numbers as text", () => {
    const csv = enrollmentCsv([
      {
        name: 'Nakul, "N."',
        niatId: "NIAT-1",
        university: "Hyderabad",
        phone: "+919800000000",
        email: "nakul@example.com",
        raised: 3,
        primaryOrganisation: "AOSSIE",
        secondaryOrganisation: "FOSSASIA",
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Name,NIAT ID,NIAT university,Phone number,No of PR raised,Primary organisation,Secondary organisation");
    expect(csv).toContain("NIAT-1,Hyderabad,");
    expect(csv).toContain('"Nakul, ""N."""');
    expect(csv).toContain("'+919800000000,3,AOSSIE,FOSSASIA");
    expect(csv).not.toContain("nakul@example.com");
  });
});
