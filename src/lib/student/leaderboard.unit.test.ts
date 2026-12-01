import { describe, expect, it } from "vitest";

import { rankLeaderboard, scoreContributions } from "@/lib/student/leaderboard";

const organisation = {
  name: "AboutCode",
  websiteUrl: "https://aboutcode.example",
  repositoryUrl: "https://github.com/aboutcode-org",
  projects: [],
};

describe("student leaderboard", () => {
  it("counts organisation pull requests once and includes Pre Month Prep", () => {
    const score = scoreContributions(
      [organisation],
      [
        { url: "https://github.com/aboutcode-org/site/pull/1", repository: "aboutcode-org/site", mergedAt: new Date("2026-11-02") },
        { url: "https://github.com/aboutcode-org/site/pull/1", repository: "aboutcode-org/site", mergedAt: new Date("2026-11-02") },
        { url: "https://github.com/other/site/pull/9", repository: "other/site", mergedAt: null },
      ],
      [{ url: "https://github.com/aboutcode-org/site/pull/4", mergedAt: null }],
    );
    expect(score).toEqual({ raised: 2, gPoints: 1 });
  });

  it("counts a merged Pre Month Prep pull request as one G-point", () => {
    const score = scoreContributions(
      [organisation],
      [{ url: "https://github.com/aboutcode-org/site/pull/1", repository: "aboutcode-org/site", mergedAt: null }],
      [{ url: "https://github.com/aboutcode-org/site/pull/1", mergedAt: new Date("2026-11-20") }],
    );
    expect(score).toEqual({ raised: 1, gPoints: 1 });
  });

  it("ranks by pull requests raised and gives the same position to an equal count", () => {
    const rows = rankLeaderboard([
      { userId: "b", name: "Bina", raised: 2, gPoints: 0 },
      { userId: "a", name: "Asha", raised: 4, gPoints: 1 },
      { userId: "c", name: "Cara", raised: 2, gPoints: 2 },
    ]);
    expect(rows.map((row) => [row.position, row.name, row.gPoints])).toEqual([
      [1, "Asha", 1],
      [2, "Cara", 2],
      [2, "Bina", 0],
    ]);
  });
});