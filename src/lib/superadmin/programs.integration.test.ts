import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { createOrganisation, disapproveOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { createProgram, getProgram, listLinkableProducts, setLinkedOrganisationLimit, updateProgram, updateProgramSprint } from "@/lib/superadmin/programs";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@program-test.example";

let superadminId = "";
let adminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Program ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const admin = await insertUser({
    role: "ADMIN",
    email: `admin${domain}`,
    firstName: "Ada",
    lastName: "Admin",
  });
  superadminId = superadmin.id;
  adminId = admin.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Program ");
});

describe("programs", () => {
  it("lists linkable products for a user whose role grants only the programs screen", async () => {
    const refused = await listLinkableProducts(adminId);
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const role = await db.applicationRole.create({
      data: { name: `Program planner ${superadminId.slice(0, 8)}`, screens: ["programs"], createdById: superadminId },
      select: { id: true },
    });
    await db.user.update({ where: { id: adminId }, data: { applicationRoleId: role.id } });

    const allowed = await listLinkableProducts(adminId);
    expect(allowed.ok).toBe(true);

    await db.user.update({ where: { id: adminId }, data: { applicationRoleId: null } });
    await db.applicationRole.delete({ where: { id: role.id } });
  });

  it("opens a five-month program for selected products and stores month and week timeline items", async () => {
    const suffix = superadminId.slice(0, 8);
    const niat = await createProduct(superadminId, {
      category: "NIAT",
      name: `Program NIAT ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const academy = await createProduct(superadminId, {
      category: "NON_NIAT",
      name: `Program Academy ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(niat.ok && academy.ok).toBe(true);
    if (!niat.ok || !academy.ok) {
      return;
    }

    const organisation = await createOrganisation(superadminId, {
      name: `Program Org ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-org.example",
      repositoryUrl: "https://github.com/program-org",
      technologies: ["React"],
    });
    expect(organisation.ok).toBe(true);
    if (!organisation.ok) {
      return;
    }

    const created = await createProgram(superadminId, {
      name: `Cohort ${suffix}`,
      productIds: [niat.data.id],
      organisationIds: [organisation.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const timeline = await getProgram(superadminId, created.data.id);
    expect(timeline.ok).toBe(true);
    if (!timeline.ok) {
      return;
    }
    expect(timeline.data.months).toHaveLength(4);
    expect(timeline.data.startsOn).toBe("2026-11-15");
    expect(timeline.data.endsOn).toBe("2027-03-14");
    expect(timeline.data.months.map((month) => month.sprintName)).toEqual(["Sprint 1", "Sprint 2", "Sprint 3", "Sprint 4"]);
    expect(timeline.data.months[0]?.startDay).toBe(15);
    expect(timeline.data.months[0]?.monthlyPullRequests).toBe(8);
    expect(timeline.data.months[0]?.weeklyPullRequests).toBe(2);
    expect(timeline.data.months[0]?.mentorMonthlyPullRequests).toBe(8);
    expect(timeline.data.months[0]?.mentorWeeklyPullRequests).toBe(2);
    expect(timeline.data.months[0]?.weeks.length).toBeGreaterThan(0);
    expect(timeline.data.productIds).toEqual([niat.data.id]);
    expect(timeline.data.organisationIds).toEqual([organisation.data.id]);

    const first = timeline.data.months[0];
    if (!first) {
      return;
    }
    const named = await updateProgramSprint(superadminId, created.data.id, first.id, {
      sprintName: "Foundation",
      monthlyPullRequests: 8,
      weeklyPullRequests: 2,
      mentorMonthlyPullRequests: 8,
      mentorWeeklyPullRequests: 2,
    });
    expect(named.ok).toBe(true);
    const tooManyForAWeek = await updateProgramSprint(superadminId, created.data.id, first.id, {
      sprintName: "Foundation",
      monthlyPullRequests: 8,
      weeklyPullRequests: 9,
      mentorMonthlyPullRequests: 8,
      mentorWeeklyPullRequests: 2,
    });
    expect(tooManyForAWeek.ok).toBe(false);

    const lengthened = await updateProgram(superadminId, created.data.id, {
      name: `cohort ${suffix}`,
      productIds: [niat.data.id, academy.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-05-14T00:00:00.000Z"),
    });
    expect(lengthened.ok).toBe(true);
    const longer = await getProgram(superadminId, created.data.id);
    expect(longer.ok && longer.data.months).toHaveLength(6);
    expect(longer.ok && longer.data.months[0]?.sprintName).toBe("Foundation");

    const shortened = await updateProgram(superadminId, created.data.id, {
      name: `cohort ${suffix}`,
      productIds: [niat.data.id, academy.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(shortened.ok).toBe(true);
    await expect(db.programMonth.count({ where: { programId: created.data.id } })).resolves.toBe(4);

    const tooSoon = await updateProgram(superadminId, created.data.id, {
      name: `cohort ${suffix}`,
      productIds: [niat.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2026-11-01T00:00:00.000Z"),
    });
    expect(tooSoon.ok).toBe(false);

    expect(longer.ok && longer.data.organisationIds).toEqual([organisation.data.id]);

    const links = await db.programProduct.findMany({ where: { programId: created.data.id }, select: { productId: true } });
    expect(links.map((link) => link.productId).sort()).toEqual([academy.data.id, niat.data.id].sort());

    const duplicate = await createProgram(superadminId, {
      name: `Cohort ${suffix}`,
      productIds: [academy.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(duplicate.ok).toBe(false);

    const missingProduct = await createProgram(superadminId, {
      name: `Other ${suffix}`,
      productIds: ["6f1e6d6a-3c2b-4a19-9d0e-1a2b3c4d5e6f"],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(missingProduct.ok).toBe(false);

    await disapproveOrganisation(superadminId, `Program Org ${suffix}`);
    const hidden = await getProgram(superadminId, created.data.id);
    expect(hidden.ok && hidden.data.organisationIds).toEqual([]);
    const rejected = await updateProgram(superadminId, created.data.id, {
      name: `cohort ${suffix}`,
      productIds: [niat.data.id],
      organisationIds: [organisation.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(rejected.ok).toBe(false);

    const refused = await createProgram(adminId, {
      name: `Blocked ${suffix}`,
      productIds: [niat.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(refused.ok).toBe(false);
  });

  it("links another approved organisation when a previously linked organisation is no longer approved", async () => {
    const suffix = superadminId.slice(0, 8);
    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Program Link Product ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const kept = await createOrganisation(superadminId, {
      name: `Program Link Kept ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-link-kept.example",
      repositoryUrl: "https://github.com/program-link-kept",
      technologies: ["React"],
    });
    const retired = await createOrganisation(superadminId, {
      name: `Program Link Retired ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-link-retired.example",
      repositoryUrl: "https://github.com/program-link-retired",
      technologies: ["React"],
    });
    const added = await createOrganisation(superadminId, {
      name: `Program Link Added ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-link-added.example",
      repositoryUrl: "https://github.com/program-link-added",
      technologies: ["React"],
    });
    expect(product.ok && kept.ok && retired.ok && added.ok).toBe(true);
    if (!product.ok || !kept.ok || !retired.ok || !added.ok) {
      return;
    }

    const created = await createProgram(superadminId, {
      name: `Program Link Cohort ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [kept.data.id, retired.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    expect((await disapproveOrganisation(superadminId, `Program Link Retired ${suffix}`)).ok).toBe(true);
    const visible = await getProgram(superadminId, created.data.id);
    expect(visible.ok && visible.data.organisationIds).toEqual([kept.data.id]);

    const saved = await updateProgram(superadminId, created.data.id, {
      name: `Program Link Cohort ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [kept.data.id, added.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(saved.ok).toBe(true);
    const timeline = await getProgram(superadminId, created.data.id);
    expect(timeline.ok && [...timeline.data.organisationIds].sort()).toEqual([added.data.id, kept.data.id].sort());
  });

  it("keeps a program within its linked organisation limit until that limit is raised", async () => {
    const suffix = `${superadminId.slice(0, 8)}-limit`;
    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Program Limit ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const first = await createOrganisation(superadminId, {
      name: `Program Limit One ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-limit-one.example",
      repositoryUrl: "https://github.com/program-limit-one",
      technologies: ["React"],
    });
    const second = await createOrganisation(superadminId, {
      name: `Program Limit Two ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://program-limit-two.example",
      repositoryUrl: "https://github.com/program-limit-two",
      technologies: ["Go"],
    });
    expect(product.ok && first.ok && second.ok).toBe(true);
    if (!product.ok || !first.ok || !second.ok) {
      return;
    }

    const created = await createProgram(superadminId, {
      name: `Program Limit Cohort ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [first.data.id],
      linkedOrganisationLimit: 1,
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    const opened = await getProgram(superadminId, created.data.id);
    expect(opened.ok && opened.data.linkedOrganisationLimit).toBe(1);

    const input = {
      name: `Program Limit Cohort ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [first.data.id, second.data.id],
      startsOn: new Date("2026-11-15T00:00:00.000Z"),
      endsOn: new Date("2027-03-14T00:00:00.000Z"),
    };
    expect(await updateProgram(superadminId, created.data.id, input)).toMatchObject({
      ok: false,
      fieldErrors: { organisationIds: ["Choose 1 organisation or fewer."] },
    });
    expect(await setLinkedOrganisationLimit(superadminId, created.data.id, 0)).toMatchObject({ ok: false });
    expect((await setLinkedOrganisationLimit(superadminId, created.data.id, 2)).ok).toBe(true);
    expect((await updateProgram(superadminId, created.data.id, input)).ok).toBe(true);
  });
});
