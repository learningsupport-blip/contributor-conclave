import { describe, expect, it } from "vitest";

import { pullRequestMatchesOrganisation } from "@/lib/mentor/organisation-pull-request";

describe("pull request organisation match", () => {
  it("uses the GitHub account on the repository link", () => {
    expect(
      pullRequestMatchesOrganisation({
        organisationName: "OWASP Foundation",
        websiteUrl: "https://owasp.org/",
        repositoryUrl: "https://github.com/kubernetes",
        repository: "owasp/owasp-java-encoder",
      }),
    ).toBe(false);
  });

  it("accepts the organisation website when no GitHub account is stored", () => {
    expect(
      pullRequestMatchesOrganisation({
        organisationName: "OWASP Foundation",
        websiteUrl: "https://owasp.org/",
        repositoryUrl: "https://owasp.org/",
        repository: "owasp/owasp-java-encoder",
      }),
    ).toBe(true);
  });

  it("accepts a Mifos pull request on the openMF GitHub account", () => {
    expect(
      pullRequestMatchesOrganisation({
        organisationName: "The Mifos Initiative",
        websiteUrl: "https://mifos.org/",
        repositoryUrl: "https://github.com/openMF",
        repository: "openMF/mcp-mifosx",
      }),
    ).toBe(true);
  });

  it("rejects a Mifos pull request when only the website is stored", () => {
    expect(
      pullRequestMatchesOrganisation({
        organisationName: "The Mifos Initiative",
        websiteUrl: "https://mifos.org/",
        repositoryUrl: "https://mifos.org/",
        repository: "openMF/mcp-mifosx",
      }),
    ).toBe(false);
  });

  it("rejects a pull request from a different account", () => {
    expect(
      pullRequestMatchesOrganisation({
        organisationName: "OWASP Foundation",
        websiteUrl: "https://owasp.org/",
        repositoryUrl: "https://owasp.org/",
        repository: "example/demo",
      }),
    ).toBe(false);
  });
});
