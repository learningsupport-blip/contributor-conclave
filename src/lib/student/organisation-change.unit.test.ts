import { describe, expect, it } from "vitest";

import { departedOrganisationIds, organisationChangeCounts } from "@/lib/student/organisation-change";

describe("departed organisation ids", () => {
  it("keeps both organisations when only their roles swap", () => {
    expect(
      departedOrganisationIds(
        { primaryId: "org-1", secondaryId: "org-2" },
        { primaryId: "org-2", secondaryId: "org-1" },
      ),
    ).toEqual({ primaryId: null, secondaryId: null });
  });

  it("records each organisation that leaves the pair", () => {
    expect(
      departedOrganisationIds(
        { primaryId: "org-1", secondaryId: "org-2" },
        { primaryId: "org-3", secondaryId: "org-4" },
      ),
    ).toEqual({ primaryId: "org-1", secondaryId: "org-2" });
    expect(
      departedOrganisationIds(
        { primaryId: "org-1", secondaryId: "org-2" },
        { primaryId: "org-1", secondaryId: "org-4" },
      ),
    ).toEqual({ primaryId: null, secondaryId: "org-2" });
  });

  it("counts change events and the organisations replaced in them", () => {
    expect(
      organisationChangeCounts([
        {
          id: "1",
          changedAt: "01/12/2026",
          removedNames: ["Org 1", "Org 2"],
          nextPrimaryName: "Org 3",
          nextSecondaryName: "Org 4",
          pullRequests: [],
        },
        {
          id: "2",
          changedAt: "02/12/2026",
          removedNames: ["Org 4"],
          nextPrimaryName: "Org 3",
          nextSecondaryName: "Org 5",
          pullRequests: [],
        },
      ]),
    ).toEqual({ times: 2, organisations: 3 });
  });
});
