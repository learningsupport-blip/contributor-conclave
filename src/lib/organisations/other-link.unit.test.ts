import { describe, expect, it } from "vitest";

import { normalizeOtherLink, otherLinksFromInput, parseOtherPullRequest, repositoryMatchesOtherLink } from "@/lib/organisations/other-link";

describe("organisation other links", () => {
  it("stores an https repository address and accepts pull requests under it", () => {
    expect(normalizeOtherLink(" https://Git.OWASPBLT.org/BLT/ ")).toBe("https://git.owaspblt.org/BLT");
    expect(parseOtherPullRequest("https://git.owaspblt.org/BLT/pull/341")).toEqual({
      url: "https://git.owaspblt.org/BLT/pull/341",
      repository: "git.owaspblt.org/BLT",
      number: 341,
    });
    expect(repositoryMatchesOtherLink("git.owaspblt.org/BLT", "https://git.owaspblt.org/BLT")).toBe(true);
    expect(repositoryMatchesOtherLink("git.owaspblt.org/BLT/frontend", "https://git.owaspblt.org/BLT")).toBe(true);
    expect(repositoryMatchesOtherLink("git.owaspblt.org/BL", "https://git.owaspblt.org/BLT")).toBe(false);
  });

  it("accepts GitLab merge requests and Gitea pull requests under the saved link", () => {
    expect(parseOtherPullRequest("https://gitlab.example.org/owasp/blt/-/merge_requests/12/diffs")).toEqual({
      url: "https://gitlab.example.org/owasp/blt/-/merge_requests/12",
      repository: "gitlab.example.org/owasp/blt",
      number: 12,
    });
    expect(parseOtherPullRequest("https://git.example.org/org/blt/pulls/4")).toMatchObject({ number: 4 });
  });

  it("rejects GitHub, a bare host, and a link that is not https", () => {
    expect(normalizeOtherLink("https://github.com/owasp/blt")).toBeNull();
    expect(normalizeOtherLink("https://git.owaspblt.org")).toBeNull();
    expect(normalizeOtherLink("http://git.owaspblt.org/BLT")).toBeNull();
    expect(parseOtherPullRequest("https://example.com/pull/1")).toBeNull();
    const saved = otherLinksFromInput(["https://git.owaspblt.org/BLT", " https://git.owaspblt.org/BLT/ ", "https://github.com/owasp"]);
    expect(saved.ok).toBe(false);
  });
});
