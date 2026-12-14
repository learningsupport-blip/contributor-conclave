import type { OrganisationChangeView } from "@/lib/student/organisation-change";

export type ManagedMentorOrganisation = {
  id: string;
  name: string;
  approved: boolean;
};

export type ManagedMentor = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeId: string | null;
  mobileNumber: string | null;
  githubUsername: string | null;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  kind: "GSOC" | "EXTERNAL_GSOC" | "EX_GSOC";
  active: boolean;
  registeredAt: string;
  organisations: ManagedMentorOrganisation[];
  programs: {
    programId: string;
    programName: string;
    choosesOrganisations: boolean;
    organisationsUnlocked: boolean;
    organisationChangeRequested: boolean;
    organisationCount: number;
    selectedIds: string[];
    organisations: { id: string; name: string }[];
    options: { id: string; name: string }[];
    organisationChanges: OrganisationChangeView[];
  }[];
};
