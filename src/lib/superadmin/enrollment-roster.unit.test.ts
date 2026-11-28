import { describe, expect, it } from "vitest";

import { enrollmentListScrolls, matchingRoster } from "@/lib/superadmin/enrollment-roster";

const people = [
  { name: "Ada Lovelace", email: "ada@example.com", primaryName: "Kubernetes", secondaryName: "React" },
  { name: "Grace Hopper", email: "grace@navy.example", primaryName: null, secondaryName: null },
];

describe("enrollment roster", () => {
  it("scrolls only after more than 10 people", () => {
    expect(enrollmentListScrolls(10)).toBe(false);
    expect(enrollmentListScrolls(11)).toBe(true);
  });

  it("matches a name, email, or organisation and keeps the full list when the search is blank", () => {
    expect(matchingRoster(people, " ")).toEqual(people);
    expect(matchingRoster(people, "LOVE")).toEqual([people[0]]);
    expect(matchingRoster(people, "navy.example")).toEqual([people[1]]);
    expect(matchingRoster(people, "react")).toEqual([people[0]]);
    expect(matchingRoster(people, "missing")).toEqual([]);
  });
});
