import { describe, expect, it } from "vitest";

import { searchableOrganisationOptions } from "@/lib/student/program-enrollment-shared";

const organisations = [
  { id: "about", name: "AboutCode" },
  { id: "accord", name: "Accord Project" },
  { id: "aossie", name: "AOSSIE" },
  { id: "cdli", name: "CDLI" },
  { id: "owasp", name: "OWASP Foundation" },
];

describe("student organisation search", () => {
  it("filters by name and removes the organisation chosen in the other field", () => {
    expect(searchableOrganisationOptions(organisations, "acc", "about").map((organisation) => organisation.id)).toEqual(["accord"]);
    expect(searchableOrganisationOptions(organisations, "a", "about").map((organisation) => organisation.id)).toEqual(["accord", "aossie", "owasp"]);
    expect(searchableOrganisationOptions(organisations, "owasp", "about").map((organisation) => organisation.name)).toEqual(["OWASP Foundation"]);
    expect(searchableOrganisationOptions(organisations, "", "accord").some((organisation) => organisation.id === "accord")).toBe(false);
  });
});
