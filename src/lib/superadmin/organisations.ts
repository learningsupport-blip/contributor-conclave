import { randomUUID } from "node:crypto";

import { z } from "zod";

import { db } from "@/lib/db";
import { githubAccountFromRepositoryUrl } from "@/lib/github/active-projects";
import { logError } from "@/lib/log";
import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { otherLinksFromInput } from "@/lib/organisations/other-link";
import { customOrganisationSchema, githubAccountUrlSchema, type OrganisationInput } from "@/lib/superadmin/organisation-validation";

const UMBRELLA_LINK_LIMIT = 20;

export type OrganisationRecord = {
  id: string;
  name: string;
  program: string;
  websiteUrl: string;
  repositoryUrl: string;
  repositoryUrlLocked: boolean;
  umbrella: boolean;
  githubLinks: { repositoryUrl: string }[];
  otherLinks: { repositoryUrl: string }[];
  technologies: string[];
  approved: boolean;
  custom: boolean;
};

const organisationSelect = {
  id: true,
  name: true,
  program: true,
  websiteUrl: true,
  repositoryUrl: true,
  repositoryUrlLocked: true,
  umbrella: true,
  githubLinks: { select: { repositoryUrl: true }, orderBy: { createdAt: "asc" as const } },
  otherLinks: { select: { repositoryUrl: true }, orderBy: { createdAt: "asc" as const } },
  technologies: true,
  approved: true,
  custom: true,
} as const;

function umbrellaAccounts(primaryUrl: string, links: string[]): { ok: true; urls: string[] } | { ok: false; messages: string[] } {
  const seen = new Set<string>();
  const primary = githubAccountFromRepositoryUrl(primaryUrl);
  if (primary) {
    seen.add(primary);
  }
  const urls: string[] = [];
  const messages: string[] = [];
  for (const link of links) {
    if (!link.trim()) {
      continue;
    }
    const parsed = githubAccountUrlSchema.safeParse(link);
    if (!parsed.success) {
      messages.push(parsed.error.issues[0]?.message ?? "Enter a GitHub organisation link, such as https://github.com/owner.");
      continue;
    }
    const account = githubAccountFromRepositoryUrl(parsed.data);
    if (!account || seen.has(account)) {
      continue;
    }
    seen.add(account);
    urls.push(parsed.data);
  }
  if (messages.length > 0) {
    return { ok: false, messages };
  }
  if (urls.length > UMBRELLA_LINK_LIMIT) {
    return { ok: false, messages: [`An umbrella organisation can list up to ${UMBRELLA_LINK_LIMIT} GitHub accounts.`] };
  }
  return { ok: true, urls };
}

export async function listStoredOrganisations(
  actorId: string,
): Promise<AdminSuccess<OrganisationRecord[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const organisations = await db.organisation.findMany({
    orderBy: { createdAt: "desc" },
    take: 1000,
    select: organisationSelect,
  });

  return { ok: true, data: organisations };
}

export async function listOrganisations(
  actorId: string,
): Promise<AdminSuccess<OrganisationRecord[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const organisations = await db.organisation.findMany({
    where: { approved: true },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: organisationSelect,
  });

  return { ok: true, data: organisations };
}

export async function approveOrganisation(
  actorId: string,
  input: Omit<OrganisationInput, "technologies"> & { technologies: string[] },
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const existing = await db.organisation.findFirst({
    where: { name: { equals: input.name, mode: "insensitive" } },
    select: { id: true, repositoryUrlLocked: true },
  });
  if (existing) {
    try {
      const organisation = await db.organisation.update({
        where: { id: existing.id },
        data: {
          approved: true,
          program: input.program,
          websiteUrl: input.websiteUrl,
          ...(existing.repositoryUrlLocked ? {} : { repositoryUrl: input.repositoryUrl }),
          technologies: input.technologies,
        },
        select: organisationSelect,
      });
      return { ok: true, data: organisation };
    } catch (error) {
      logError("organisation_approve_failed", { name: error instanceof Error ? error.name : "Error" });
      return { ok: false, code: "invalid", message: "The organisation could not be approved." };
    }
  }

  return createOrganisation(actorId, input);
}

export async function disapproveOrganisation(
  actorId: string,
  name: string,
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 120) {
    return { ok: false, code: "invalid", message: "That organisation cannot be disapproved." };
  }

  const existing = await db.organisation.findFirst({
    where: { name: { equals: trimmed, mode: "insensitive" }, approved: true },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, code: "invalid", message: "That organisation is not approved." };
  }

  try {
    const organisation = await db.organisation.update({
      where: { id: existing.id },
      data: { approved: false },
      select: organisationSelect,
    });
    return { ok: true, data: organisation };
  } catch (error) {
    logError("organisation_disapprove_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisation could not be disapproved." };
  }
}

type OrganisationWrite = Omit<OrganisationInput, "technologies"> & { technologies: string[] };

export async function approveOrganisations(
  actorId: string,
  inputs: OrganisationWrite[],
): Promise<AdminSuccess<{ updated: number }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }
  if (inputs.length === 0) {
    return { ok: false, code: "invalid", message: "No organisations are listed to approve." };
  }

  const existing = await db.organisation.findMany({ select: { id: true, name: true, repositoryUrlLocked: true } });
  const byName = new Map(existing.map((organisation) => [organisation.name.toLowerCase(), organisation]));

  try {
    let updated = 0;
    await db.$transaction(
      async (tx) => {
        for (const input of inputs) {
          const current = byName.get(input.name.toLowerCase());
          if (current) {
            await tx.organisation.update({
              where: { id: current.id },
              data: {
                approved: true,
                program: input.program,
                websiteUrl: input.websiteUrl,
                ...(current.repositoryUrlLocked ? {} : { repositoryUrl: input.repositoryUrl }),
                technologies: input.technologies,
              },
            });
          } else {
            const created = await tx.organisation.create({
              data: {
                name: input.name,
                program: input.program,
                websiteUrl: input.websiteUrl,
                repositoryUrl: input.repositoryUrl,
                technologies: input.technologies,
                approved: true,
                createdById: actor.data.id,
              },
              select: { id: true, name: true },
            });
            byName.set(created.name.toLowerCase(), { id: created.id, name: created.name, repositoryUrlLocked: false });
          }
          updated += 1;
        }
      },
      { timeout: 60_000 },
    );
    return { ok: true, data: { updated } };
  } catch (error) {
    logError("organisation_approve_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisations could not be approved." };
  }
}

export async function disapproveOrganisations(
  actorId: string,
  names: string[],
): Promise<AdminSuccess<{ updated: number }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const wanted = new Set(names.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 0 && name.length <= 120));
  if (wanted.size === 0) {
    return { ok: false, code: "invalid", message: "No organisations are listed to disapprove." };
  }

  const existing = await db.organisation.findMany({
    where: { approved: true },
    select: { id: true, name: true },
  });
  const ids = existing.filter((organisation) => wanted.has(organisation.name.toLowerCase())).map((organisation) => organisation.id);
  if (ids.length === 0) {
    return { ok: false, code: "invalid", message: "None of the listed organisations are approved." };
  }

  try {
    const result = await db.organisation.updateMany({
      where: { id: { in: ids } },
      data: { approved: false },
    });
    return { ok: true, data: { updated: result.count } };
  } catch (error) {
    logError("organisation_disapprove_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisations could not be disapproved." };
  }
}

export async function setOrganisationGithubUrl(
  actorId: string,
  id: string,
  repositoryUrl: string,
  umbrellaInput: { umbrella: boolean; githubLinks: string[]; otherLinks?: string[] } = { umbrella: false, githubLinks: [] },
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }
  const parsed = githubAccountUrlSchema.safeParse(repositoryUrl);
  if (!parsed.success) {
    return adminInvalid("Enter a GitHub organisation link, such as https://github.com/owner.", {
      repositoryUrl: parsed.error.issues.map((issue) => issue.message),
    });
  }
  const accounts = umbrellaInput.umbrella ? umbrellaAccounts(parsed.data, umbrellaInput.githubLinks) : { ok: true as const, urls: [] };
  if (!accounts.ok) {
    return adminInvalid("Enter a GitHub organisation link, such as https://github.com/owner.", {
      githubLink: accounts.messages,
    });
  }
  const others = otherLinksFromInput(umbrellaInput.otherLinks ?? []);
  if (!others.ok) {
    return adminInvalid("Enter an https repository link, such as https://git.example.org/BLT.", {
      otherLink: others.messages,
    });
  }
  if (!z.uuid().safeParse(id).success) {
    return adminInvalid("Approve this organisation before saving a GitHub link.");
  }
  const current = await db.organisation.findUnique({ where: { id }, select: { id: true } });
  if (!current) {
    return adminInvalid("Approve this organisation before saving a GitHub link.");
  }

  try {
    const organisation = await db.$transaction(async (tx) => {
      await tx.organisation.update({
        where: { id: current.id },
        data: {
          repositoryUrl: parsed.data,
          repositoryUrlLocked: true,
          umbrella: umbrellaInput.umbrella,
        },
      });
      await tx.organisationGithubLink.deleteMany({ where: { organisationId: current.id } });
      await tx.organisationOtherLink.deleteMany({ where: { organisationId: current.id } });
      if (others.urls.length > 0) {
        const createdAt = Date.now();
        await tx.organisationOtherLink.createMany({
          data: others.urls.map((url, index) => ({
            id: randomUUID(),
            organisationId: current.id,
            repositoryUrl: url,
            createdAt: new Date(createdAt + index),
          })),
        });
      }
      if (accounts.urls.length > 0) {
        const createdAt = Date.now();
        await tx.organisationGithubLink.createMany({
          data: accounts.urls.map((url, index) => ({
            id: randomUUID(),
            organisationId: current.id,
            repositoryUrl: url,
            createdAt: new Date(createdAt + index),
          })),
        });
      }
      return tx.organisation.findUniqueOrThrow({ where: { id: current.id }, select: organisationSelect });
    });
    return { ok: true, data: organisation };
  } catch (error) {
    logError("organisation_github_url_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The GitHub link could not be saved." };
  }
}

export async function createCustomOrganisation(
  actorId: string,
  input: { name: string; repositoryUrl: string },
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  const parsed = customOrganisationSchema.safeParse(input);
  if (!parsed.success) {
    return adminInvalid("Enter an organisation name and a GitHub link.");
  }

  const existing = await db.organisation.findFirst({
    where: { name: { equals: parsed.data.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) {
    return adminInvalid("An organisation with this name already exists.", {
      name: ["An organisation with this name already exists."],
    });
  }

  try {
    const organisation = await db.organisation.create({
      data: {
        name: parsed.data.name,
        program: "GSOC",
        websiteUrl: parsed.data.repositoryUrl,
        repositoryUrl: parsed.data.repositoryUrl,
        technologies: [],
        approved: false,
        custom: true,
        createdById: actor.data.id,
      },
      select: organisationSelect,
    });
    return { ok: true, data: organisation };
  } catch (error) {
    logError("organisation_create_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisation could not be saved." };
  }
}

async function customOrganisation(id: string) {
  if (!z.uuid().safeParse(id).success) {
    return null;
  }
  return db.organisation.findFirst({
    where: { id, custom: true },
    select: { id: true, name: true },
  });
}

export async function updateCustomOrganisation(
  actorId: string,
  id: string,
  input: { name: string; repositoryUrl: string },
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }
  const parsed = customOrganisationSchema.safeParse(input);
  if (!parsed.success) {
    return adminInvalid("Enter an organisation name and a GitHub link.");
  }
  const current = await customOrganisation(id);
  if (!current) {
    return adminInvalid("That organisation cannot be edited.");
  }
  const duplicate = await db.organisation.findFirst({
    where: { id: { not: current.id }, name: { equals: parsed.data.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate) {
    return adminInvalid("An organisation with this name already exists.", {
      name: ["An organisation with this name already exists."],
    });
  }

  try {
    const organisation = await db.organisation.update({
      where: { id: current.id },
      data: {
        name: parsed.data.name,
        websiteUrl: parsed.data.repositoryUrl,
        repositoryUrl: parsed.data.repositoryUrl,
      },
      select: organisationSelect,
    });
    return { ok: true, data: organisation };
  } catch (error) {
    logError("organisation_update_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisation could not be saved." };
  }
}

export async function deleteCustomOrganisation(
  actorId: string,
  id: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }
  const current = await customOrganisation(id);
  if (!current) {
    return adminInvalid("That organisation cannot be deleted.");
  }

  try {
    await db.$transaction(async (tx) => {
      const projects = await tx.project.findMany({
        where: { organisationId: current.id },
        select: { id: true },
      });
      const projectIds = projects.map((project) => project.id);
      if (projectIds.length > 0) {
        await tx.studentProjectWork.deleteMany({ where: { projectId: { in: projectIds } } });
        await tx.project.deleteMany({ where: { id: { in: projectIds } } });
      }
      await tx.mentorRaisedPullRequest.deleteMany({ where: { organisationId: current.id } });
      await tx.mentorOrganisation.deleteMany({ where: { organisationId: current.id } });
      await tx.prepSubmission.deleteMany({ where: { organisationId: current.id } });
      await tx.programPod.deleteMany({ where: { organisationId: current.id } });
      await tx.studentProgramOrganisation.deleteMany({ where: { organisationId: current.id } });
      await tx.mentorProgramOrganisation.deleteMany({ where: { organisationId: current.id } });
      await tx.programOrganisation.deleteMany({ where: { organisationId: current.id } });
      await tx.organisation.delete({ where: { id: current.id } });
    });
    return { ok: true, data: { id: current.id } };
  } catch (error) {
    logError("organisation_delete_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisation could not be deleted." };
  }
}

export async function createOrganisation(
  actorId: string,
  input: Omit<OrganisationInput, "technologies"> & { technologies: string[] },
): Promise<AdminSuccess<OrganisationRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "resources");
  if (!actor.ok) {
    return actor;
  }

  try {
    const organisation = await db.organisation.create({
      data: {
        name: input.name,
        program: input.program,
        websiteUrl: input.websiteUrl,
        repositoryUrl: input.repositoryUrl,
        technologies: input.technologies,
        approved: true,
        createdById: actor.data.id,
      },
      select: organisationSelect,
    });
    return { ok: true, data: organisation };
  } catch (error) {
    logError("organisation_create_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, code: "invalid", message: "The organisation could not be saved." };
  }
}
