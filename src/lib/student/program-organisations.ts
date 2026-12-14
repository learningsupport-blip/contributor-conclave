import { db } from "@/lib/db";
import { pullRequestMatchesOrganisation } from "@/lib/mentor/organisation-pull-request";
import { repositoryMatchesOtherLink } from "@/lib/organisations/other-link";

export const gsocOrganisationWhere = { approved: true, program: { equals: "GSOC", mode: "insensitive" as const } };

export type LinkedOrganisation = {
  id: string;
  name: string;
  websiteUrl: string;
  repositoryUrl: string;
};

type OrganisationTarget = {
  name: string;
  websiteUrl: string;
  repositoryUrl: string;
};

export function repositoryMatchesOrganisation(repository: string, organisation: OrganisationTarget): boolean {
  return pullRequestMatchesOrganisation({
    organisationName: organisation.name,
    websiteUrl: organisation.websiteUrl,
    repositoryUrl: organisation.repositoryUrl,
    repository,
  });
}

type AcceptedOrganisation = OrganisationTarget & {
  umbrella?: boolean;
  githubLinks?: { repositoryUrl: string }[];
  otherLinks?: { repositoryUrl: string }[];
  projects?: { websiteUrl: string; repositoryUrl: string }[];
};

/** The organisation's own GitHub account, its projects, and each umbrella sub-organisation account. */
export const organisationAcceptsRepository = (repository: string, organisation: AcceptedOrganisation): boolean => {
  if (repositoryMatchesOrganisation(repository, organisation)) {
    return true;
  }
  if (
    organisation.projects?.some((project) =>
      repositoryMatchesOrganisation(repository, {
        name: organisation.name,
        websiteUrl: project.websiteUrl,
        repositoryUrl: project.repositoryUrl,
      }),
    )
  ) {
    return true;
  }
  if (
    organisation.otherLinks?.some((link) => repositoryMatchesOtherLink(repository, link.repositoryUrl))
  ) {
    return true;
  }
  if (!organisation.umbrella) {
    return false;
  }
  return (
    organisation.githubLinks?.some((link) =>
      repositoryMatchesOrganisation(repository, {
        name: organisation.name,
        websiteUrl: "",
        repositoryUrl: link.repositoryUrl,
      }),
    ) ?? false
  );
};

async function enrolledProductId(userId: string): Promise<string | null> {
  const profile = await db.studentProfile.findUnique({
    where: { userId },
    select: { productId: true },
  });
  return profile?.productId ?? null;
}

export async function listLinkedOrganisations(userId: string): Promise<LinkedOrganisation[]> {
  const productId = await enrolledProductId(userId);
  if (!productId) {
    return [];
  }

  const organisations = await db.organisation.findMany({
    where: {
      approved: true,
      programs: { some: { program: { products: { some: { productId } } } } },
    },
    orderBy: { name: "asc" },
    take: 40,
    select: { id: true, name: true, websiteUrl: true, repositoryUrl: true },
  });
  return organisations;
}

/** Pull requests count only for the organisations the student chose after enrolling. */
export async function submissionOrganisationError(userId: string, repository: string): Promise<string | null> {
  const enrollmentCount = await db.programEnrollment.count({ where: { student: { userId } } });
  if (enrollmentCount === 0) {
    return null;
  }

  const enrollments = await db.programEnrollment.findMany({
    where: { student: { userId } },
    select: {
      program: { select: { active: true } },
      organisations: {
        where: { organisation: gsocOrganisationWhere },
        select: {
          role: true,
          organisation: {
            select: {
              name: true,
              websiteUrl: true,
              repositoryUrl: true,
              umbrella: true,
              githubLinks: { select: { repositoryUrl: true } },
              otherLinks: { select: { repositoryUrl: true } },
              projects: { select: { websiteUrl: true, repositoryUrl: true } },
            },
          },
        },
      },
    },
  });
  const activeEnrollments = enrollments.filter((enrollment) => enrollment.program.active);
  if (activeEnrollments.length === 0) {
    return "This program is inactive.";
  }
  const complete = activeEnrollments.filter((enrollment) => {
    const roles = new Set(enrollment.organisations.map((choice) => choice.role));
    return roles.has("PRIMARY") && roles.has("SECONDARY");
  });
  if (complete.length === 0) {
    return "Choose a primary organisation and a secondary organisation before submitting a pull request.";
  }
  const organisations = complete.flatMap((enrollment) =>
    enrollment.organisations.filter((choice) => choice.role === "PRIMARY").map((choice) => choice.organisation),
  );

  const allowed = organisations.some((organisation) => organisationAcceptsRepository(repository, organisation));
  if (!allowed) {
    return "Submit a pull request to your primary organisation.";
  }
  return null;
}

/** A non-GitHub pull request is accepted only when a chosen organisation saved that repository link. */
export async function otherLinkSubmissionAllowed(userId: string, repository: string): Promise<boolean> {
  const enrollments = await db.programEnrollment.findMany({
    where: { student: { userId }, program: { active: true } },
    select: {
      organisations: {
        where: { role: "PRIMARY", organisation: gsocOrganisationWhere },
        select: { organisation: { select: { otherLinks: { select: { repositoryUrl: true } } } } },
      },
    },
  });
  return enrollments.some((enrollment) =>
    enrollment.organisations.some((choice) =>
      choice.organisation.otherLinks.some((link) => repositoryMatchesOtherLink(repository, link.repositoryUrl)),
    ),
  );
}
