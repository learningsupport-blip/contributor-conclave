import { describe, expect, it } from "vitest";

import { departedMentorOrganisationIds } from "@/lib/mentor/organisation-change";

describe("departed mentor organisations", () => {
  it("keeps a reorder of the same organisations", () => {
    expect(departedMentorOrganisationIds(["a", "b", "c"], ["c", "a", "b"])).toEqual([]);
  });

  it("returns each organisation that left the set once", () => {
    expect(departedMentorOrganisationIds(["a", "b", "a"], ["b", "c"])).toEqual(["a"]);
  });
});
