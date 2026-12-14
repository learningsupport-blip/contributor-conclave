import { describe, expect, it } from "vitest";

import { organisationAcceptsRepository, repositoryMatchesOrganisation } from "@/lib/student/program-organisations";

describe("linked organisation pull requests", () => {
  it("accepts a pull request opened under the organisation GitHub account", () => {
    expect(
      repositoryMatchesOrganisation("kubernetes/website", {
        name: "Kubernetes",
        websiteUrl: "https://kubernetes.io",
        repositoryUrl: "https://github.com/kubernetes",
      }),
    ).toBe(true);
    expect(
      repositoryMatchesOrganisation("octocat/hello", {
        name: "Kubernetes",
        websiteUrl: "https://kubernetes.io",
        repositoryUrl: "https://github.com/kubernetes",
      }),
    ).toBe(false);
  });

  it("accepts a sub organisation pull request only while the organisation is an umbrella", () => {
    const organisation = {
      name: "Apache",
      websiteUrl: "https://apache.org",
      repositoryUrl: "https://github.com/apache",
      umbrella: true,
      githubLinks: [{ repositoryUrl: "https://github.com/fineract" }],
      projects: [],
    };
    expect(organisationAcceptsRepository("fineract/fineract", organisation)).toBe(true);
    expect(organisationAcceptsRepository("apache/commons", organisation)).toBe(true);
    expect(organisationAcceptsRepository("other/site", organisation)).toBe(false);
    expect(organisationAcceptsRepository("fineract/fineract", { ...organisation, umbrella: false })).toBe(false);
  });

  it("accepts a pull request under an other repository link", () => {
    const organisation = {
      name: "OWASP",
      websiteUrl: "https://owasp.org",
      repositoryUrl: "https://github.com/OWASP",
      otherLinks: [{ repositoryUrl: "https://git.owaspblt.org/BLT" }],
    };
    expect(organisationAcceptsRepository("git.owaspblt.org/BLT", organisation)).toBe(true);
    expect(organisationAcceptsRepository("git.owaspblt.org/BLT/frontend", organisation)).toBe(true);
    expect(organisationAcceptsRepository("git.owaspblt.org/other", organisation)).toBe(false);
  });
});
