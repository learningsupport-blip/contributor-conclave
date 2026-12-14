import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { insertUser, removeFixtures } from "@/test/fixtures";
import { approveOrganisation, approveOrganisations, createCustomOrganisation, createOrganisation, deleteCustomOrganisation, disapproveOrganisation, disapproveOrganisations, listOrganisations, listStoredOrganisations, setOrganisationGithubUrl, updateCustomOrganisation } from "@/lib/superadmin/organisations";
import { parseOtherPullRequest } from "@/lib/organisations/other-link";
import { organisationAcceptsRepository, repositoryMatchesOrganisation } from "@/lib/student/program-organisations";
import { listLinkableOrganisations } from "@/lib/superadmin/programs";
import { getStudentOpportunities, saveStudentInterests } from "@/lib/student/opportunities";

const domain = "@organisation-test.example";

let superadminId = "";
let adminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Organisation ");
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
  await removeFixtures(domain, "Organisation ");
});

const input = {
  name: "Kubernetes",
  program: "GSOC" as const,
  websiteUrl: "https://kubernetes.io",
  repositoryUrl: "https://github.com/kubernetes",
  technologies: ["React", "Typescript"] as ("React" | "Typescript")[],
};

describe("organisations", () => {
  it("refuses an admin and lets a super admin save an organisation", async () => {
    const refused = await createOrganisation(adminId, input);
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const created = await createOrganisation(superadminId, input);
    expect(created.ok).toBe(true);

    const listed = await listOrganisations(superadminId);
    expect(listed.ok).toBe(true);
    if (listed.ok && created.ok) {
      expect(listed.data.some((organisation) => organisation.id === created.data.id)).toBe(true);
    }
  });

  it("approves a GSoC organisation once and shows it to a student with that stack", async () => {
    const student = await insertUser({
      role: "STUDENT",
      email: `student${domain}`,
      firstName: "Sam",
      lastName: "Student",
    });
    const catalogOrganisation = {
      name: "Organisation Catalog",
      program: "GSOC" as const,
      websiteUrl: "https://catalog.example",
      repositoryUrl: "https://catalog.example",
      technologies: ["Javascript"] as ("Javascript")[],
    };

    const refused = await approveOrganisation(adminId, catalogOrganisation);
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const first = await approveOrganisation(superadminId, catalogOrganisation);
    const second = await approveOrganisation(superadminId, catalogOrganisation);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.data.id).toBe(first.data.id);
    }

    const saved = await saveStudentInterests(student.id, ["Javascript"]);
    expect(saved.ok).toBe(true);
    const opportunities = await getStudentOpportunities(student.id);
    expect(opportunities.ok).toBe(true);
    if (opportunities.ok) {
      expect(opportunities.data.organisations.map((organisation) => organisation.name)).toContain("Organisation Catalog");
    }

    const refusedDisapproval = await disapproveOrganisation(adminId, catalogOrganisation.name);
    expect(refusedDisapproval).toMatchObject({ ok: false, code: "forbidden" });

    const hidden = await disapproveOrganisation(superadminId, catalogOrganisation.name);
    expect(hidden.ok).toBe(true);
    const listed = await listOrganisations(superadminId);
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data.some((organisation) => organisation.name === catalogOrganisation.name)).toBe(false);
    }
    const after = await getStudentOpportunities(student.id);
    expect(after.ok).toBe(true);
    if (after.ok) {
      expect(after.data.organisations.map((organisation) => organisation.name)).not.toContain("Organisation Catalog");
    }

    const restored = await approveOrganisation(superadminId, catalogOrganisation);
    expect(restored.ok).toBe(true);
    if (restored.ok && first.ok) {
      expect(restored.data.id).toBe(first.data.id);
      expect(restored.data.approved).toBe(true);
    }
  });

  it("keeps a saved GitHub account when the organisation is approved again", async () => {
    const created = await approveOrganisation(superadminId, {
      name: "Organisation Mifos",
      program: "GSOC",
      websiteUrl: "https://mifos.org/",
      repositoryUrl: "https://mifos.org/",
      technologies: ["Javascript"],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const refused = await setOrganisationGithubUrl(adminId, created.data.id, "https://github.com/openMF");
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const saved = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/openMF");
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.data.repositoryUrl).toBe("https://github.com/openMF");
      expect(saved.data.repositoryUrlLocked).toBe(true);
      expect(saved.data.websiteUrl).toBe("https://mifos.org/");
    }

    const again = await approveOrganisation(superadminId, {
      name: "Organisation Mifos",
      program: "GSOC",
      websiteUrl: "https://mifos.org/",
      repositoryUrl: "https://mifos.org/",
      technologies: ["Javascript"],
    });
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.data.repositoryUrl).toBe("https://github.com/openMF");
      expect(again.data.repositoryUrlLocked).toBe(true);
      expect(
        repositoryMatchesOrganisation("openMF/mcp-mifosx", {
          name: again.data.name,
          websiteUrl: again.data.websiteUrl,
          repositoryUrl: again.data.repositoryUrl,
        }),
      ).toBe(true);
    }
  });

  it("accepts pull requests from each GitHub account saved on an umbrella organisation", async () => {
    const created = await approveOrganisation(superadminId, {
      name: "Organisation Umbrella",
      program: "GSOC",
      websiteUrl: "https://umbrella.example",
      repositoryUrl: "https://github.com/umbrella-org",
      technologies: ["Javascript"],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const invalid = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/umbrella-org", {
      umbrella: true,
      githubLinks: ["https://mifos.org"],
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.fieldErrors?.githubLink?.length).toBeGreaterThan(0);
    }

    const saved = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/umbrella-org", {
      umbrella: true,
      githubLinks: ["https://github.com/sub-one", " https://github.com/Sub-One ", "https://github.com/umbrella-org", "https://github.com/sub-two/repo"],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }
    expect(saved.data.umbrella).toBe(true);
    expect(saved.data.githubLinks.map((link) => link.repositoryUrl)).toEqual(["https://github.com/sub-one", "https://github.com/sub-two/repo"]);
    expect(organisationAcceptsRepository("sub-two/project", saved.data)).toBe(true);
    expect(organisationAcceptsRepository("umbrella-org/site", saved.data)).toBe(true);
    expect(organisationAcceptsRepository("other/project", saved.data)).toBe(false);

    const closed = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/umbrella-org", {
      umbrella: false,
      githubLinks: ["https://github.com/sub-one"],
    });
    expect(closed.ok).toBe(true);
    if (closed.ok) {
      expect(closed.data.umbrella).toBe(false);
      expect(closed.data.githubLinks).toEqual([]);
      expect(organisationAcceptsRepository("sub-two/project", closed.data)).toBe(false);
      expect(organisationAcceptsRepository("umbrella-org/site", closed.data)).toBe(true);
    }
  });

  it("accepts a pull request under an other repository link saved on the organisation", async () => {
    const created = await approveOrganisation(superadminId, {
      name: "Organisation Other Host",
      program: "GSOC",
      websiteUrl: "https://owasp.example",
      repositoryUrl: "https://github.com/owasp",
      technologies: ["Javascript"],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const saved = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/owasp", {
      umbrella: false,
      githubLinks: [],
      otherLinks: [" https://Git.OWASPBLT.org/BLT/ ", "https://github.com/owasp/blt"],
    });
    expect(saved.ok).toBe(false);

    const accepted = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/owasp", {
      umbrella: false,
      githubLinks: [],
      otherLinks: [" https://Git.OWASPBLT.org/BLT/ "],
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) {
      return;
    }
    expect(accepted.data.otherLinks.map((link) => link.repositoryUrl)).toEqual(["https://git.owaspblt.org/BLT"]);
    const pull = parseOtherPullRequest("https://git.owaspblt.org/BLT/pull/341");
    expect(pull?.repository).toBe("git.owaspblt.org/BLT");
    expect(pull && organisationAcceptsRepository(pull.repository, accepted.data)).toBe(true);
    expect(organisationAcceptsRepository("git.owaspblt.org/other", accepted.data)).toBe(false);

    const kept = await setOrganisationGithubUrl(superadminId, created.data.id, "https://github.com/owasp", {
      umbrella: true,
      githubLinks: ["https://github.com/owasp-sub"],
      otherLinks: ["https://git.owaspblt.org/BLT"],
    });
    expect(kept.ok && kept.data.umbrella).toBe(true);
    if (kept.ok) {
      expect(kept.data.otherLinks.map((link) => link.repositoryUrl)).toEqual(["https://git.owaspblt.org/BLT"]);
      expect(organisationAcceptsRepository("owasp-sub/site", kept.data)).toBe(true);
    }
  });

  it("approves and disapproves every organisation in a list", async () => {
    const first = {
      name: "Organisation Bulk One",
      program: "GSOC" as const,
      websiteUrl: "https://bulk-one.example",
      repositoryUrl: "https://github.com/bulk-one",
      technologies: ["React"] as ("React")[],
    };
    const second = {
      name: "Organisation Bulk Two",
      program: "GSOC" as const,
      websiteUrl: "https://bulk-two.example",
      repositoryUrl: "https://github.com/bulk-two",
      technologies: ["Python"] as ("Python")[],
    };

    const refused = await approveOrganisations(adminId, [first, second]);
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const approved = await approveOrganisations(superadminId, [first, second]);
    expect(approved).toMatchObject({ ok: true, data: { updated: 2 } });

    const listed = await listOrganisations(superadminId);
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data.map((organisation) => organisation.name)).toEqual(expect.arrayContaining([first.name, second.name]));
    }

    const hidden = await disapproveOrganisations(superadminId, [first.name, second.name]);
    expect(hidden).toMatchObject({ ok: true, data: { updated: 2 } });
    const after = await listOrganisations(superadminId);
    expect(after.ok).toBe(true);
    if (after.ok) {
      expect(after.data.some((organisation) => organisation.name === first.name || organisation.name === second.name)).toBe(false);
    }
  });

  it("keeps a custom organisation unapproved until it is approved for program linking", async () => {
    const refused = await createCustomOrganisation(adminId, {
      name: "Organisation Custom",
      repositoryUrl: "https://github.com/organisation-custom",
    });
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const created = await createCustomOrganisation(superadminId, {
      name: "Organisation Custom",
      repositoryUrl: "https://github.com/organisation-custom",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    expect(created.data.approved).toBe(false);
    expect(created.data.custom).toBe(true);
    expect(created.data.program).toBe("GSOC");

    const refusedEdit = await updateCustomOrganisation(adminId, created.data.id, {
      name: "Organisation Custom Renamed",
      repositoryUrl: "https://github.com/organisation-custom-renamed",
    });
    expect(refusedEdit).toMatchObject({ ok: false, code: "forbidden" });
    const renamed = await updateCustomOrganisation(superadminId, created.data.id, {
      name: "Organisation Custom Renamed",
      repositoryUrl: "https://github.com/organisation-custom-renamed",
    });
    expect(renamed.ok).toBe(true);
    if (renamed.ok) {
      expect(renamed.data.name).toBe("Organisation Custom Renamed");
      expect(renamed.data.repositoryUrl).toBe("https://github.com/organisation-custom-renamed");
      expect(renamed.data.approved).toBe(false);
    }

    const duplicate = await createCustomOrganisation(superadminId, {
      name: "organisation custom renamed",
      repositoryUrl: "https://github.com/organisation-custom",
    });
    expect(duplicate).toMatchObject({ ok: false, code: "invalid" });

    const approvedOnly = await listOrganisations(superadminId);
    expect(approvedOnly.ok).toBe(true);
    if (approvedOnly.ok) {
      expect(approvedOnly.data.some((organisation) => organisation.id === created.data.id)).toBe(false);
    }

    const stored = await listStoredOrganisations(superadminId);
    expect(stored.ok).toBe(true);
    if (stored.ok) {
      expect(stored.data.some((organisation) => organisation.id === created.data.id)).toBe(true);
    }

    const approved = await approveOrganisation(superadminId, {
      name: "Organisation Custom Renamed",
      program: "GSOC",
      websiteUrl: "https://github.com/organisation-custom-renamed",
      repositoryUrl: "https://github.com/organisation-custom-renamed",
      technologies: [],
    });
    expect(approved.ok).toBe(true);
    if (approved.ok) {
      expect(approved.data.id).toBe(created.data.id);
      expect(approved.data.approved).toBe(true);
    }

    const linkable = await listLinkableOrganisations(superadminId);
    expect(linkable.ok).toBe(true);
    if (linkable.ok) {
      expect(linkable.data.some((organisation) => organisation.id === created.data.id)).toBe(true);
    }
    expect(
      repositoryMatchesOrganisation("organisation-custom-renamed/site", {
        name: "Organisation Custom Renamed",
        websiteUrl: "https://github.com/organisation-custom-renamed",
        repositoryUrl: "https://github.com/organisation-custom-renamed",
      }),
    ).toBe(true);

    const refusedDelete = await deleteCustomOrganisation(adminId, created.data.id);
    expect(refusedDelete).toMatchObject({ ok: false, code: "forbidden" });
    const removed = await deleteCustomOrganisation(superadminId, created.data.id);
    expect(removed.ok).toBe(true);
    const afterDelete = await listStoredOrganisations(superadminId);
    expect(afterDelete.ok).toBe(true);
    if (afterDelete.ok) {
      expect(afterDelete.data.some((organisation) => organisation.id === created.data.id)).toBe(false);
    }
    expect((await deleteCustomOrganisation(superadminId, created.data.id)).ok).toBe(false);
    const kubernetes = afterDelete.ok ? afterDelete.data.find((organisation) => organisation.name === "Kubernetes") : undefined;
    if (kubernetes) {
      expect((await deleteCustomOrganisation(superadminId, kubernetes.id)).ok).toBe(false);
    }
  });
});
