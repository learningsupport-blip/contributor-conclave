import { describe, expect, it } from "vitest";

import { repositoryMatchesOrganisation } from "@/lib/student/program-organisations";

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
});
