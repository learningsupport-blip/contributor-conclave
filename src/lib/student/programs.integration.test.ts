import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { listLinkedOrganisations } from "@/lib/student/program-organisations";
import { enrollInProgram, saveOrganisationChoices, saveOrganisationReselection } from "@/lib/student/program-enrollment";
import { getEnrolledProgram, listEnrolledPrograms } from "@/lib/student/programs";
import { submitStudentPullRequest } from "@/lib/student/submissions";
import { assignMentorOrganisations } from "@/lib/superadmin/mentors";
import { createOrganisation, disapproveOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { removeProgramPod, savePodSession, saveProgramPod } from "@/lib/superadmin/program-pods";
import { saveDirectedSession, saveProgramSession, saveSessionRecording, removeProgramSession } from "@/lib/superadmin/program-sessions";
import { grantSprintProgress, setReselectionOpen, setStudentOrganisations, setStudentOrganisationsUnlocked, setSubmissionMerged } from "@/lib/superadmin/student-programs";
import { createProgram, getProgram, setProgramActive, updateProgram } from "@/lib/superadmin/programs";
import { insertTechStack, insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@student-program-test.example";

let superadminId = "";
let enrolledId = "";
let outsiderId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Student program ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const enrolled = await insertUser({
    role: "STUDENT",
    email: `enrolled${domain}`,
    firstName: "Enrolled",
    lastName: "Student",
  });
  const outsider = await insertUser({
    role: "STUDENT",
    email: `outsider${domain}`,
    firstName: "Other",
    lastName: "Student",
  });
  superadminId = superadmin.id;
  enrolledId = enrolled.id;
  outsiderId = outsider.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Student program ");
});

describe("enrolled programs", () => {
  it("shows only programs opened for the student's product", async () => {
    const suffix = superadminId.slice(0, 8);
    const own = await createProduct(superadminId, {
      category: "NIAT",
      name: `Student program NIAT ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const other = await createProduct(superadminId, {
      category: "NON_NIAT",
      name: `Student program Academy ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(own.ok && other.ok).toBe(true);
    if (!own.ok || !other.ok) {
      return;
    }

    await db.studentProfile.update({ where: { userId: enrolledId }, data: { productId: own.data.id } });

    const visible = await createProgram(superadminId, {
      name: `Visible ${suffix}`,
      productIds: [own.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    const hidden = await createProgram(superadminId, {
      name: `Hidden ${suffix}`,
      productIds: [other.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-05-14T00:00:00.000Z"),
    });
    expect(visible.ok && hidden.ok).toBe(true);
    if (!visible.ok || !hidden.ok) {
      return;
    }

    const programs = await listEnrolledPrograms(enrolledId);
    expect(programs).toEqual([]);
    await expect(listEnrolledPrograms(outsiderId)).resolves.toEqual([]);
    await expect(getEnrolledProgram(enrolledId, visible.data.id)).resolves.toBeNull();

    const organisation = await createOrganisation(superadminId, {
      name: `Student program org ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://student-program.example",
      repositoryUrl: "https://github.com/student-program",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Student program secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://student-secondary.example",
      repositoryUrl: "https://github.com/student-secondary",
      technologies: ["React"],
    });
    expect(organisation.ok && secondary.ok).toBe(true);
    if (!organisation.ok || !secondary.ok || !visible.ok) {
      return;
    }
    const linked = await updateProgram(superadminId, visible.data.id, {
      name: `Visible ${suffix}`,
      productIds: [own.data.id],
      organisationIds: [organisation.data.id, secondary.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(linked.ok).toBe(true);
    const joined = await enrollInProgram(enrolledId, visible.data.id, false);
    expect(joined.ok).toBe(false);
    const enrolled = await enrollInProgram(enrolledId, visible.data.id, true);
    expect(enrolled.ok).toBe(true);
    await expect(listEnrolledPrograms(enrolledId)).resolves.toEqual([]);
    const saved = await saveOrganisationChoices(enrolledId, visible.data.id, organisation.data.id, secondary.data.id);
    expect(saved.ok).toBe(true);
    const sameOrganisation = await saveOrganisationChoices(enrolledId, visible.data.id, organisation.data.id, organisation.data.id);
    expect(sameOrganisation.ok).toBe(false);

    const profile = await db.studentProfile.findUnique({ where: { userId: enrolledId }, select: { id: true } });
    expect(profile).toBeTruthy();
    if (!profile) {
      return;
    }
    const stack = await insertTechStack(`Student program stack ${suffix}`);
    const raised = ["2026-11-16T00:00:00.000Z", "2026-11-16T00:00:00.000Z", "2026-12-14T00:00:00.000Z", "2026-12-14T00:00:00.000Z", "2026-12-14T00:00:00.000Z", "2026-12-14T00:00:00.000Z", "2026-12-14T00:00:00.000Z", "2026-12-14T00:00:00.000Z"];
    await db.pRSubmission.createMany({
      data: raised.map((submittedAt, index) => ({
        studentId: profile.id,
        githubPrUrl: `https://github.com/student-program/site/pull/${suffix}-${index}`,
        repository: "student-program/site",
        techStackId: stack.id,
        submittedAt: new Date(submittedAt),
      })),
    });

    const programsAfterChoice = await listEnrolledPrograms(enrolledId);
    expect(programsAfterChoice.map((program) => program.id)).toEqual([visible.data.id]);
    const timeline = await getEnrolledProgram(enrolledId, visible.data.id);
    expect(timeline?.months).toHaveLength(4);
    expect(timeline?.months[0]?.sprintName).toBe("Sprint 1");
    expect(timeline?.months[0]?.weeks.length).toBeGreaterThan(0);
    expect(timeline?.months[0]?.monthlyPullRequests).toBe(8);
    expect(timeline?.months[0]?.weeklyPullRequests).toBe(2);
    expect(timeline?.months[0]?.submitted).toBe(8);
    expect(timeline?.months[0]?.qualified).toBe(true);
    expect(timeline?.months[0]?.weeks[0]?.submitted).toBe(2);
    expect(timeline?.months[0]?.weeks[1]?.submitted).toBe(0);
    expect(timeline?.months[0]?.weeks[4]?.submitted).toBe(6);
    expect(timeline?.spanLabel.length).toBeGreaterThan(0);

    await db.gitHubAccount.create({ data: { userId: enrolledId, username: `student-program-${suffix}` } });
    const checker = {
      validatePullRequestUrl: async (): Promise<GitHubResult<ValidatedPullRequest>> => ({
        ok: true,
        data: {
          owner: "student-program",
          repo: "site",
          number: 3,
          url: "https://github.com/student-program/site/pull/3",
          pullRequest: {
            number: 3,
            title: "Add a guide",
            body: null,
            state: "open",
            draft: false,
            merged: false,
            htmlUrl: "https://github.com/student-program/site/pull/3",
            authorLogin: `student-program-${suffix}`,
            headRef: "guide",
            baseRef: "main",
            createdAt: "2026-11-16T00:00:00Z",
            updatedAt: "2026-11-16T00:00:00Z",
            commits: 1,
            additions: 1,
            deletions: 0,
            changedFiles: 1,
          },
        },
      }),
    };
    const blocked = await submitStudentPullRequest(
      enrolledId,
      { techStackId: stack.id, pullRequestUrl: "https://github.com/octocat/hello/pull/7" },
      { validatePullRequestUrl: async () => { throw new Error("unlinked repository should not be checked"); } },
    );
    expect(blocked.ok).toBe(false);
    const accepted = await submitStudentPullRequest(
      enrolledId,
      { techStackId: stack.id, pullRequestUrl: "https://github.com/student-program/site/pull/3" },
      checker,
    );
    expect(accepted.ok).toBe(true);
    const secondaryOnly = await submitStudentPullRequest(
      enrolledId,
      { techStackId: stack.id, pullRequestUrl: "https://github.com/student-secondary/site/pull/9" },
      { validatePullRequestUrl: async () => { throw new Error("secondary repository should not be checked"); } },
    );
    expect(secondaryOnly.ok).toBe(false);

    await disapproveOrganisation(superadminId, organisation.data.name);
    await disapproveOrganisation(superadminId, secondary.data.name);
    await expect(listLinkedOrganisations(enrolledId)).resolves.toEqual([]);
  });

  it("gives the meeting link for the mentor who covers the one chosen organisation", async () => {
    const suffix = `session-${superadminId.slice(0, 8)}`;
    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Student program sessions ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(product.ok).toBe(true);
    if (!product.ok) {
      return;
    }
    await db.studentProfile.update({ where: { userId: enrolledId }, data: { productId: product.data.id } });

    const chosenOrganisation = await createOrganisation(superadminId, {
      name: `Student program chosen ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://chosen.example",
      repositoryUrl: "https://github.com/chosen-org",
      technologies: ["React"],
    });
    const otherOrganisation = await createOrganisation(superadminId, {
      name: `Student program other ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://other.example",
      repositoryUrl: "https://github.com/other-org",
      technologies: ["React"],
    });
    expect(chosenOrganisation.ok && otherOrganisation.ok).toBe(true);
    if (!chosenOrganisation.ok || !otherOrganisation.ok) {
      return;
    }

    const program = await createProgram(superadminId, {
      name: `Sessions ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [chosenOrganisation.data.id, otherOrganisation.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2026-12-14T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    const detail = await getProgram(superadminId, program.data.id);
    expect(detail.ok).toBe(true);
    if (!detail.ok) {
      return;
    }
    const monthId = detail.data.months[0]?.id;
    expect(monthId).toBeTruthy();
    if (!monthId) {
      return;
    }

    const coveringMentor = await insertUser({
      role: "MENTOR",
      email: `covering${domain}`,
      firstName: "Covering",
      lastName: "Mentor",
      approvalStatus: "APPROVED",
    });
    const otherMentor = await insertUser({
      role: "MENTOR",
      email: `other-mentor${domain}`,
      firstName: "Other",
      lastName: "Mentor",
      approvalStatus: "APPROVED",
    });
    expect(coveringMentor.mentorProfile && otherMentor.mentorProfile).toBeTruthy();
    if (!coveringMentor.mentorProfile || !otherMentor.mentorProfile) {
      return;
    }
    expect((await assignMentorOrganisations(superadminId, coveringMentor.id, [chosenOrganisation.data.id])).ok).toBe(true);
    expect((await assignMentorOrganisations(superadminId, otherMentor.id, [otherOrganisation.data.id])).ok).toBe(true);

    const enrolled = await enrollInProgram(enrolledId, program.data.id, true);
    expect(enrolled.ok).toBe(true);
    expect((await saveOrganisationChoices(enrolledId, program.data.id, chosenOrganisation.data.id, otherOrganisation.data.id)).ok).toBe(true);
    expect((await saveOrganisationChoices(enrolledId, program.data.id, chosenOrganisation.data.id, chosenOrganisation.data.id)).ok).toBe(false);

    const visible = await saveProgramSession(superadminId, {
      programId: program.data.id,
      monthId,
      name: "Foundation session",
      startsAt: "2026-11-06T20:00",
      meetingUrl: "https://meet.example/foundation",
      mentorIds: [coveringMentor.mentorProfile.id],
    });
    const hidden = await saveProgramSession(superadminId, {
      programId: program.data.id,
      monthId,
      name: "Other organisation session",
      startsAt: "2026-11-08T20:00",
      meetingUrl: "https://meet.example/other",
      mentorIds: [otherMentor.mentorProfile.id],
    });
    expect(visible.ok && hidden.ok).toBe(true);
    if (!visible.ok) {
      return;
    }

    const timeline = await getEnrolledProgram(enrolledId, program.data.id);
    expect(timeline?.months[0]?.sessions.map((session) => session.name)).toEqual(["Foundation session"]);
    expect(timeline?.months[0]?.sessions[0]?.meetingUrl).toBe("https://meet.example/foundation");
    expect(timeline?.months[0]?.sessions[0]?.mentorNames).toEqual(["Covering Mentor"]);
    expect(timeline?.months[0]?.sessions[0]?.status).toBe("COMPLETED");

    const renamed = await saveProgramSession(superadminId, {
      programId: program.data.id,
      monthId,
      sessionId: visible.data.id,
      name: "Renamed session",
      startsAt: "2026-11-06T20:00",
      meetingUrl: "https://meet.example/renamed",
      mentorIds: [coveringMentor.mentorProfile.id],
    });
    expect(renamed.ok).toBe(true);
    const afterRename = await getEnrolledProgram(enrolledId, program.data.id);
    expect(afterRename?.months[0]?.sessions[0]?.name).toBe("Renamed session");
    expect(afterRename?.months[0]?.sessions[0]?.meetingUrl).toBe("https://meet.example/renamed");

    expect((await removeProgramSession(superadminId, program.data.id, visible.data.id)).ok).toBe(true);
    const afterRemove = await getEnrolledProgram(enrolledId, program.data.id);
    expect(afterRemove?.months[0]?.sessions).toEqual([]);
  });

  it("keeps sprint access, reselection, G-points, and sessions under superadmin control", async () => {
    const suffix = `rules-${superadminId.slice(0, 8)}`;
    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Student program rules ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(product.ok).toBe(true);
    if (!product.ok) {
      return;
    }
    await db.studentProfile.update({ where: { userId: enrolledId }, data: { productId: product.data.id } });
    await db.studentProfile.update({ where: { userId: outsiderId }, data: { productId: product.data.id } });
    const primary = await createOrganisation(superadminId, {
      name: `Student program primary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://primary.example",
      repositoryUrl: "https://github.com/primary-org",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Student program side ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://side.example",
      repositoryUrl: "https://github.com/side-org",
      technologies: ["React"],
    });
    expect(primary.ok && secondary.ok).toBe(true);
    if (!primary.ok || !secondary.ok) {
      return;
    }
    const program = await createProgram(superadminId, {
      name: `Rules ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [primary.data.id, secondary.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-05-14T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    expect((await enrollInProgram(enrolledId, program.data.id, true)).ok).toBe(true);
    expect((await enrollInProgram(outsiderId, program.data.id, true)).ok).toBe(true);
    expect((await saveOrganisationChoices(enrolledId, program.data.id, primary.data.id, secondary.data.id)).ok).toBe(true);
    expect((await saveOrganisationChoices(outsiderId, program.data.id, primary.data.id, secondary.data.id)).ok).toBe(true);

    const before = await getEnrolledProgram(enrolledId, program.data.id);
    expect(before?.months[1]?.locked).toBe(true);
    expect(before?.reselectionOpen).toBe(false);
    expect(before?.gPoints).toBe(0);
    const monthId = before?.months[1]?.id;
    const firstMonthId = before?.months[0]?.id;
    expect(monthId && firstMonthId).toBeTruthy();
    if (!monthId || !firstMonthId) {
      return;
    }
    expect((await grantSprintProgress(superadminId, enrolledId, program.data.id, monthId)).ok).toBe(true);
    const waived = await getEnrolledProgram(enrolledId, program.data.id);
    expect(waived?.months[1]?.locked).toBe(false);

    const profile = await db.studentProfile.findUnique({ where: { userId: enrolledId }, select: { id: true } });
    const stack = await insertTechStack(`Student program rules ${suffix}`);
    expect(profile).toBeTruthy();
    if (!profile) {
      return;
    }
    const primarySubmission = await db.pRSubmission.create({
      data: {
        studentId: profile.id,
        githubPrUrl: `https://github.com/primary-org/site/pull/${suffix}`,
        repository: "primary-org/site",
        techStackId: stack.id,
        submittedAt: new Date("2026-11-16T00:00:00.000Z"),
      },
      select: { id: true },
    });
    const secondarySubmission = await db.pRSubmission.create({
      data: {
        studentId: profile.id,
        githubPrUrl: `https://github.com/side-org/site/pull/${suffix}`,
        repository: "side-org/site",
        techStackId: stack.id,
        submittedAt: new Date("2026-11-16T00:00:00.000Z"),
      },
      select: { id: true },
    });
    expect((await setSubmissionMerged(superadminId, enrolledId, primarySubmission.id, true)).ok).toBe(true);
    expect((await setSubmissionMerged(superadminId, enrolledId, secondarySubmission.id, true)).ok).toBe(true);
    const scored = await getEnrolledProgram(enrolledId, program.data.id);
    expect(scored?.gPoints).toBe(2);
    expect(scored?.organisations.find((organisation) => organisation.role === "PRIMARY")?.merged).toBe(1);
    expect(scored?.months[0]?.qualified).toBe(false);

    expect((await saveOrganisationReselection(enrolledId, program.data.id, secondary.data.id)).ok).toBe(false);
    expect((await setReselectionOpen(superadminId, { studentUserId: enrolledId, programId: program.data.id, scope: "student", open: true })).ok).toBe(true);
    expect((await saveOrganisationReselection(enrolledId, program.data.id, secondary.data.id)).ok).toBe(false);
    expect((await setStudentOrganisations(superadminId, enrolledId, program.data.id, secondary.data.id, primary.data.id)).ok).toBe(false);
    expect((await setStudentOrganisationsUnlocked(superadminId, enrolledId, program.data.id, true)).ok).toBe(true);
    expect((await saveOrganisationReselection(enrolledId, program.data.id, secondary.data.id)).ok).toBe(false);
    expect((await setStudentOrganisations(superadminId, enrolledId, program.data.id, secondary.data.id, primary.data.id)).ok).toBe(true);
    const swapped = await getEnrolledProgram(enrolledId, program.data.id);
    expect(swapped?.organisations.find((organisation) => organisation.role === "PRIMARY")?.id).toBe(secondary.data.id);
    expect(swapped?.organisationsUnlocked).toBe(true);
    expect((await setStudentOrganisationsUnlocked(superadminId, enrolledId, program.data.id, false)).ok).toBe(true);
    expect((await setStudentOrganisations(superadminId, enrolledId, program.data.id, primary.data.id, secondary.data.id)).ok).toBe(false);

    const gsocMentor = await insertUser({
      role: "MENTOR",
      email: `pod-mentor${domain}`,
      firstName: "Pod",
      lastName: "Mentor",
      approvalStatus: "APPROVED",
    });
    const externalMentor = await insertUser({
      role: "MENTOR",
      email: `external-mentor${domain}`,
      firstName: "External",
      lastName: "Mentor",
      approvalStatus: "APPROVED",
    });
    expect(gsocMentor.mentorProfile && externalMentor.mentorProfile).toBeTruthy();
    if (!gsocMentor.mentorProfile || !externalMentor.mentorProfile) {
      return;
    }
    await db.mentorProfile.update({ where: { id: externalMentor.mentorProfile.id }, data: { kind: "EXTERNAL_GSOC" } });
    expect((await assignMentorOrganisations(superadminId, gsocMentor.id, [secondary.data.id])).ok).toBe(true);
    const enrollment = await db.programEnrollment.findUnique({
      where: { studentId_programId: { studentId: profile.id, programId: program.data.id } },
      select: { id: true },
    });
    const outsider = await db.studentProfile.findUnique({ where: { userId: outsiderId }, select: { id: true } });
    const outsiderEnrollment = outsider
      ? await db.programEnrollment.findUnique({
          where: { studentId_programId: { studentId: outsider.id, programId: program.data.id } },
          select: { id: true },
        })
      : null;
    expect(enrollment && outsiderEnrollment).toBeTruthy();
    if (!enrollment || !outsiderEnrollment) {
      return;
    }
    const pod = await saveProgramPod(superadminId, {
      programId: program.data.id,
      monthId: firstMonthId,
      organisationId: secondary.data.id,
      name: "Side Org - POD",
      mentorId: gsocMentor.mentorProfile.id,
      enrollmentIds: [enrollment.id],
    });
    expect(pod.ok).toBe(true);
    if (!pod.ok) {
      return;
    }
    const podSession = await savePodSession(superadminId, {
      programId: program.data.id,
      podId: pod.data.id,
      name: "Pod meeting",
      startsAt: "2026-11-20T18:00",
      meetingUrl: "https://meet.example/pod",
      externalMentorIds: [externalMentor.mentorProfile.id],
    });
    expect(podSession.ok).toBe(true);
    if (!podSession.ok) {
      return;
    }
    const moved = await savePodSession(superadminId, {
      programId: program.data.id,
      podId: pod.data.id,
      sessionId: podSession.data.id,
      name: "Pod meeting moved",
      startsAt: "2026-11-20T19:30",
      meetingUrl: "https://meet.example/pod",
      externalMentorIds: [],
    });
    expect(moved.ok).toBe(true);
    const missing = await savePodSession(superadminId, {
      programId: program.data.id,
      podId: pod.data.id,
      sessionId: "00000000-0000-4000-8000-000000000000",
      name: "Missing session",
      startsAt: "2026-11-20T19:30",
      meetingUrl: "https://meet.example/pod",
      externalMentorIds: [],
    });
    expect(missing.ok).toBe(false);
    expect((await saveSessionRecording(superadminId, program.data.id, podSession.data.id, "https://drive.example/recording")).ok).toBe(true);
    const visible = await saveDirectedSession(superadminId, {
      programId: program.data.id,
      monthId: firstMonthId,
      name: "Individual guidance",
      startsAt: "2026-11-21T18:00",
      meetingUrl: "https://meet.example/individual",
      audience: "INDIVIDUAL",
      mentorIds: [gsocMentor.mentorProfile.id],
      enrollmentIds: [enrollment.id],
    });
    const hidden = await saveDirectedSession(superadminId, {
      programId: program.data.id,
      monthId: firstMonthId,
      name: "Someone else",
      startsAt: "2026-11-22T18:00",
      meetingUrl: "https://meet.example/hidden",
      audience: "INDIVIDUAL",
      mentorIds: [gsocMentor.mentorProfile.id],
      enrollmentIds: [outsiderEnrollment.id],
    });
    expect(visible.ok && hidden.ok).toBe(true);
    const timeline = await getEnrolledProgram(enrolledId, program.data.id);
    const names = timeline?.months[0]?.sessions.map((session) => session.name) ?? [];
    expect(names).toContain("Pod meeting moved");
    expect(names).toContain("Individual guidance");
    expect(names).not.toContain("Someone else");
    expect(timeline?.months[0]?.sessions.find((session) => session.name === "Pod meeting moved")?.recordingUrl).toBe("https://drive.example/recording");

    expect((await setProgramActive(superadminId, program.data.id, false)).ok).toBe(true);
    await expect(getEnrolledProgram(enrolledId, program.data.id)).resolves.toBeNull();
    const listed = await listEnrolledPrograms(enrolledId);
    expect(listed.find((item) => item.id === program.data.id)?.active).toBe(false);
    expect((await enrollInProgram(enrolledId, program.data.id, true)).ok).toBe(false);
    expect((await removeProgramPod(superadminId, program.data.id, pod.data.id)).ok).toBe(true);
    expect(await db.programPod.findUnique({ where: { id: pod.data.id }, select: { id: true } })).toBeNull();
    expect((await removeProgramPod(superadminId, program.data.id, pod.data.id)).ok).toBe(false);
  });
});
