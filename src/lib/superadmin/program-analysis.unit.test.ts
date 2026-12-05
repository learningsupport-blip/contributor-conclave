import { describe, expect, it } from "vitest";

import { aggregateProgramAnalysis, NO_CAMPUS_LABEL } from "@/lib/superadmin/program-analysis";

const kubernetes = {
  name: "Kubernetes",
  websiteUrl: "https://kubernetes.io",
  repositoryUrl: "https://github.com/kubernetes",
  projects: [],
};

describe("program analysis aggregation", () => {
  it("counts enrolled, raised, and merged students for each campus and product", () => {
    const result = aggregateProgramAnalysis([
      {
        campus: "Hyderabad",
        product: "NIAT",
        organisations: [kubernetes],
        submissions: [
          { url: "https://github.com/kubernetes/website/pull/1", repository: "kubernetes/website", mergedAt: new Date("2026-11-02") },
          { url: "https://github.com/kubernetes/website/pull/2", repository: "kubernetes/website", mergedAt: null },
          { url: "https://github.com/other/site/pull/9", repository: "other/site", mergedAt: new Date("2026-11-03") },
        ],
        prep: [],
      },
      {
        campus: "Hyderabad",
        product: "NIAT",
        organisations: [kubernetes],
        submissions: [],
        prep: [{ url: "https://github.com/kubernetes/website/pull/4", mergedAt: null }],
      },
      {
        campus: "Pune",
        product: "Academy",
        organisations: [],
        submissions: [],
        prep: [],
      },
    ]);

    expect(result.totals).toEqual({
      enrolled: 3,
      choseOrganisations: 2,
      studentsRaised: 2,
      studentsMerged: 1,
      pullRequestsRaised: 3,
      pullRequestsMerged: 1,
      campuses: 2,
      products: 2,
    });
    expect(result.campuses).toEqual([
      {
        label: "Hyderabad",
        enrolled: 2,
        studentsRaised: 2,
        studentsMerged: 1,
        pullRequestsRaised: 3,
        pullRequestsMerged: 1,
      },
      {
        label: "Pune",
        enrolled: 1,
        studentsRaised: 0,
        studentsMerged: 0,
        pullRequestsRaised: 0,
        pullRequestsMerged: 0,
      },
    ]);
    expect(result.products.map((row) => row.label)).toEqual(["NIAT", "Academy"]);
    expect(result.organisationChoices).toEqual([{ label: "Kubernetes", count: 2 }]);
  });

  it("groups students without a campus under one label", () => {
    const result = aggregateProgramAnalysis([
      { campus: NO_CAMPUS_LABEL, product: "NIAT", organisations: [], submissions: [], prep: [] },
      { campus: NO_CAMPUS_LABEL, product: "NIAT", organisations: [], submissions: [], prep: [] },
    ]);
    expect(result.campuses).toEqual([
      {
        label: NO_CAMPUS_LABEL,
        enrolled: 2,
        studentsRaised: 0,
        studentsMerged: 0,
        pullRequestsRaised: 0,
        pullRequestsMerged: 0,
      },
    ]);
  });
});
