import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GitHubPullRequestDetails, GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { db } from "@/lib/db";
import { enrollMentorInProgram } from "@/lib/mentor/program-enrollment";
import { listMentorRaisedPullRequests, submitMentorRaisedPullRequest } from "@/lib/mentor/raised-pull-requests";
import { assignMentorOrganisation } from "@/lib/superadmin/mentors";
import {
  getMentorPullRequestDetail,
  listMentorPullRequestSummaries,
  listRaisedPullRequests,
  refreshRaisedPullRequestDetails,
  scoreRaisedPullRequest,
} from "@/lib/superadmin/raised-pull-requests";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@raised-pr-test.example";
const pullUrl = "https://github.com/kubernetes/kubernetes/pull/10";

let superadminId = "";
let mentorId = "";
let organisationId = "";
let otherOrganisationId = "";
let merged = false;
const mentorLogin = `raiser-${randomUUID().slice(0, 8)}`;
let authorLogin = mentorLogin;

const pullRequest: GitHubPullRequestDetails = {
  number: 10,
  title: "Add a guide",
  body: "Explains the change",
  state: "open",
  draft: false,
  merged: false,
  htmlUrl: pullUrl,
  authorLogin: "mentor-raiser",
  headRef: "guide",
  baseRef: "main",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-02-01T00:00:00Z",
  commits: 2,
  additions: 20,
  deletions: 3,
  changedFiles: 4,
};

const checker = {
  async validatePullRequestUrl(): Promise<GitHubResult<ValidatedPullRequest>> {
    return {
      ok: true,
      data: {
        owner: "kubernetes",
        repo: "kubernetes",
        number: 10,
        url: pullUrl,
        pullRequest: { ...pullRequest, state: merged ? "closed" : "open", merged, authorLogin },
      },
    };
  },
};

beforeAll(async () => {
  await removeFixtures(domain, "Raised PR ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Grace",
    lastName: "Hopper",
    employeeId: `EMP-${randomUUID()}`,
    githubUsername: mentorLogin,
    approvalStatus: "APPROVED",
  });
  const otherMentor = await insertUser({
    role: "MENTOR",
    email: `other${domain}`,
    firstName: "Other",
    lastName: "Mentor",
    employeeId: `EMP-${randomUUID()}`,
    githubUsername: "other-mentor",
    approvalStatus: "APPROVED",
  });
  superadminId = superadmin.id;
  mentorId = mentor.id;
  const organisation = await db.organisation.create({
    data: {
      name: `Kubernetes ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://kubernetes.io",
      repositoryUrl: "https://github.com/kubernetes",
      technologies: ["React"],
      approved: true,
      createdById: superadmin.id,
    },
  });
  const other = await db.organisation.create({
    data: {
      name: `Other ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://example.org",
      repositoryUrl: "https://github.com/other",
      technologies: ["Typescript"],
      approved: true,
      createdById: superadmin.id,
    },
  });
  organisationId = organisation.id;
  otherOrganisationId = other.id;
  await assignMentorOrganisation(superadminId, mentorId, organisationId);
  await assignMentorOrganisation(superadminId, otherMentor.id, other.id);
});

afterAll(async () => {
  await removeFixtures(domain, "Raised PR ");
});

describe("mentor raised pull requests", () => {
  it("stores the GitHub status and lets a super admin score it out of 10", async () => {
    const wrongOrganisation = await submitMentorRaisedPullRequest(
      mentorId,
      { organisationId: otherOrganisationId, pullRequestUrl: pullUrl },
      checker,
    );
    expect(wrongOrganisation.ok).toBe(false);

    authorLogin = "someone-else";
    const wrongAuthor = await submitMentorRaisedPullRequest(
      mentorId,
      { organisationId, pullRequestUrl: pullUrl },
      checker,
    );
    expect(wrongAuthor.ok).toBe(false);

    authorLogin = mentorLogin;
    const submitted = await submitMentorRaisedPullRequest(
      mentorId,
      { organisationId, pullRequestUrl: pullUrl },
      checker,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) {
      return;
    }

    const duplicate = await submitMentorRaisedPullRequest(
      mentorId,
      { organisationId, pullRequestUrl: pullUrl },
      checker,
    );
    expect(duplicate.ok).toBe(false);

    const listed = await listMentorRaisedPullRequests(mentorId, checker);
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data[0]).toMatchObject({ status: "Open", overall: null, title: "Add a guide" });
    }

    const denied = await scoreRaisedPullRequest(mentorId, submitted.data.id, {
      clarity: "8",
      scope: "6",
      evidence: "10",
      outcome: "4",
      note: "Clear change",
    });
    expect(denied.ok).toBe(false);

    const invalid = await scoreRaisedPullRequest(superadminId, submitted.data.id, {
      clarity: "11",
      scope: "6",
      evidence: "10",
      outcome: "4",
      note: "",
    });
    expect(invalid.ok).toBe(false);

    const scored = await scoreRaisedPullRequest(superadminId, submitted.data.id, {
      clarity: "8",
      scope: "6",
      evidence: "10",
      outcome: "4",
      note: "Clear change",
    });
    expect(scored.ok).toBe(true);

    merged = true;
    const reviewed = await listRaisedPullRequests(superadminId, checker);
    expect(reviewed.ok).toBe(true);
    if (reviewed.ok) {
      expect(reviewed.data[0]).toMatchObject({
        status: "Merged",
        overall: "7",
        mentorName: "Grace Hopper",
        note: "Clear change",
      });
    }

    const programName = `Raised PR ${randomUUID()}`;
    const program = await db.program.create({
      data: {
        name: programName,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        organisations: { create: { organisationId } },
      },
      select: { id: true },
    });
    const elsewhere = await db.program.create({
      data: {
        name: `Raised PR other ${randomUUID()}`,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        organisations: { create: { organisationId: otherOrganisationId } },
      },
      select: { id: true },
    });
    expect((await enrollMentorInProgram(mentorId, program.id, [], true)).ok).toBe(true);
    const forProgram = await listRaisedPullRequests(superadminId, checker, program.id);
    const forOther = await listRaisedPullRequests(superadminId, checker, elsewhere.id);
    expect(forProgram.ok && forProgram.data.some((row) => row.url === pullUrl)).toBe(true);
    expect(forOther.ok && forOther.data).toEqual([]);

    const summaries = await listMentorPullRequestSummaries(superadminId, program.id);
    expect(summaries.ok).toBe(true);
    if (summaries.ok) {
      expect(summaries.data).toEqual([
        expect.objectContaining({
          mentorUserId: mentorId,
          mentorName: "Grace Hopper",
          programName,
          raised: 1,
          merged: 1,
          closed: 0,
        }),
      ]);
    }
    const forMentor = await listRaisedPullRequests(superadminId, checker, program.id, mentorId);
    expect(forMentor.ok && forMentor.data.every((row) => row.mentorUserId === mentorId)).toBe(true);

    const detail = await getMentorPullRequestDetail(superadminId, program.id, mentorId, checker);
    expect(detail.ok).toBe(true);
    if (detail.ok) {
      expect(detail.data).toMatchObject({
        programId: program.id,
        programName,
        mentorUserId: mentorId,
        mentorName: "Grace Hopper",
      });
      expect(detail.data.organisations[0]).toMatchObject({
        id: organisationId,
        label: "Primary organisation",
      });
      expect(detail.data.submissions.every((row) => row.organisationId === organisationId)).toBe(true);
    }
  });

  it("reads GitHub status for a mentor prep pull request and still saves a score when GitHub cannot be read", async () => {
    const prepUrl = "https://github.com/kubernetes/kubernetes/pull/11";
    const profile = await db.user.findUnique({
      where: { id: mentorId },
      select: { mentorProfile: { select: { id: true } } },
    });
    const mentorProfileId = profile?.mentorProfile?.id;
    expect(mentorProfileId).toBeTruthy();
    if (!mentorProfileId) {
      return;
    }

    const program = await db.program.create({
      data: {
        name: `Raised PR prep ${randomUUID()}`,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        organisations: { create: { organisationId } },
      },
      select: { id: true },
    });
    expect((await enrollMentorInProgram(mentorId, program.id, [], true)).ok).toBe(true);
    const prep = await db.prepSubmission.create({
      data: {
        programId: program.id,
        organisationId,
        mentorId: mentorProfileId,
        githubPrUrl: prepUrl,
        repository: "kubernetes/kubernetes",
        raisedOn: new Date("2026-11-15T00:00:00.000Z"),
      },
      select: { id: true },
    });
    const prepChecker = {
      async validatePullRequestUrl(value: string): Promise<GitHubResult<ValidatedPullRequest>> {
        if (value !== prepUrl) {
          return { ok: false, code: "not_found", message: "GitHub could not find that pull request." };
        }
        return {
          ok: true,
          data: {
            owner: "kubernetes",
            repo: "kubernetes",
            number: 11,
            url: prepUrl,
            pullRequest: {
              ...pullRequest,
              number: 11,
              title: "Prep guide",
              state: "closed",
              merged: true,
              htmlUrl: prepUrl,
              authorLogin: mentorLogin,
            },
          },
        };
      },
    };

    const listed = await listRaisedPullRequests(superadminId, prepChecker, program.id);
    expect(listed.ok).toBe(true);
    if (!listed.ok) {
      return;
    }
    const loaded = listed.data.find((row) => row.url === prepUrl);
    expect(loaded).toMatchObject({ title: "Prep guide", status: "Merged" });
    expect(loaded?.id).not.toBe(prep.id);

    const unavailable = {
      async validatePullRequestUrl(): Promise<GitHubResult<ValidatedPullRequest>> {
        return { ok: false, code: "not_found", message: "GitHub could not find that pull request." };
      },
    };
    const refreshed = await refreshRaisedPullRequestDetails(superadminId, loaded?.id ?? prep.id, unavailable);
    expect(refreshed).toMatchObject({ ok: false, message: "GitHub could not find that pull request." });

    const scored = await scoreRaisedPullRequest(
      superadminId,
      loaded?.id ?? prep.id,
      { clarity: "8", scope: "8", evidence: "8", outcome: "8", note: "Prep score" },
      unavailable,
    );
    expect(scored.ok).toBe(true);

    const offlineUrl = "https://github.com/kubernetes/kubernetes/pull/12";
    const offline = await db.prepSubmission.create({
      data: {
        programId: program.id,
        organisationId,
        mentorId: mentorProfileId,
        githubPrUrl: offlineUrl,
        repository: "kubernetes/kubernetes",
        raisedOn: new Date("2026-11-16T00:00:00.000Z"),
      },
      select: { id: true },
    });
    const offlineScore = await scoreRaisedPullRequest(
      superadminId,
      offline.id,
      { clarity: "4", scope: "4", evidence: "4", outcome: "4", note: "Saved without GitHub" },
      unavailable,
    );
    expect(offlineScore.ok).toBe(true);
    const again = await listRaisedPullRequests(superadminId, unavailable, program.id);
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.data.find((row) => row.url === prepUrl)).toMatchObject({ status: "Merged", overall: "8", note: "Prep score" });
      expect(again.data.find((row) => row.url === offlineUrl)).toMatchObject({ status: "Open", overall: "4", note: "Saved without GitHub" });
    }
  });
});
