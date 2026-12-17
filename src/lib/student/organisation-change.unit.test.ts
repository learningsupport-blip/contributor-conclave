import { describe, expect, it } from "vitest";

import { departedOrganisationIds, distinctOrganisationCount, movedOrganisationCount, organisationChangeCounts, otherOrganisationPullRequests, roleChangeCount } from "@/lib/student/organisation-change";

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
          primaryChanged: true,
          secondaryChanged: true,
          nextPrimaryName: "Org 3",
          nextSecondaryName: "Org 4",
          pullRequests: [],
        },
        {
          id: "2",
          changedAt: "02/12/2026",
          removedNames: ["Org 4"],
          primaryChanged: false,
          secondaryChanged: true,
          nextPrimaryName: "Org 3",
          nextSecondaryName: "Org 5",
          pullRequests: [],
        },
      ]),
    ).toEqual({ times: 2, organisations: 3 });
    const changes = [
      {
        id: "1",
        changedAt: "01/12/2026",
        removedNames: ["Org 1"],
        primaryChanged: true,
        secondaryChanged: false,
        nextPrimaryName: "Org 3",
        nextSecondaryName: "Org 2",
        pullRequests: [],
      },
    ];
    expect(roleChangeCount(changes, "PRIMARY")).toBe(1);
    expect(roleChangeCount(changes, "SECONDARY")).toBe(0);
    expect(distinctOrganisationCount(["Mifos", "Mifos", "52°North", "AOSSIE", "  ", "Primary organisation"])).toBe(3);
  });

  it("counts a replaced organisation under Other only when a pull request moved with it", () => {
    const emptyPrimaryChange = {
      id: "1",
      changedAt: "01/12/2026",
      removedNames: ["Mifos"],
      primaryChanged: true,
      secondaryChanged: false,
      nextPrimaryName: "AOSSIE",
      nextSecondaryName: "52°North",
      pullRequests: [],
    };
    const movedPrimaryChange = {
      ...emptyPrimaryChange,
      id: "2",
      pullRequests: [
        { url: "https://github.com/mifos/site/pull/1", repository: "mifos/site", organisationName: "Mifos", status: "Open" as const },
        { url: "https://github.com/mifos/site/pull/2", repository: "mifos/site", organisationName: "Mifos", status: "Merged" as const },
      ],
    };
    expect(movedOrganisationCount([emptyPrimaryChange])).toBe(0);
    expect(roleChangeCount([emptyPrimaryChange], "PRIMARY")).toBe(1);
    expect(movedOrganisationCount([movedPrimaryChange])).toBe(1);
    expect(movedOrganisationCount([emptyPrimaryChange, movedPrimaryChange])).toBe(1);
  });

  it("returns a pull request to the current organisation when that organisation is chosen again", () => {
    const change = {
      id: "1",
      changedAt: "16/12/2026",
      removedNames: ["Zulip"],
      primaryChanged: true,
      secondaryChanged: false,
      nextPrimaryName: "Kubeflow",
      nextSecondaryName: "The Honeynet Project",
      pullRequests: [
        { url: "https://github.com/zulip/zulip/pull/40986", repository: "zulip/zulip", organisationName: "Zulip", status: "Open" as const },
      ],
    };
    expect(otherOrganisationPullRequests([change], ["Kubeflow", "The Honeynet Project"]).get(change.pullRequests[0].url)).toBe("Zulip");
    expect(otherOrganisationPullRequests([change], ["Zulip", "Wagtail"]).size).toBe(0);
  });
});
