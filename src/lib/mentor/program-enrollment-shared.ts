import type { OrganisationChangeView } from "@/lib/student/organisation-change";

export const MENTOR_PROGRAM_ORGANISATION_COUNT = 3;

export const mentorEnrollmentGuidelines = [
  "You follow this program from its start date through its end date.",
  "Each week has a pull-request pace. The monthly total is what qualifies you for the sprint.",
  "When this program asks you to choose organisations, choose that many from the organisations linked to it.",
  "Those organisation choices stay locked until an administrator unlocks them.",
];

export type MentorProgramOffer = {
  id: string;
  name: string;
  spanLabel: string;
  choosesOrganisations: boolean;
  organisationCount: number;
  options: { id: string; name: string }[];
};

export type MentorProgramChoice = MentorProgramOffer & {
  choosesOrganisations: boolean;
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  selectedIds: string[];
  options: { id: string; name: string }[];
  organisationChanges: OrganisationChangeView[];
};

export function organisationOptionsForSlot<T extends { id: string }>(options: T[], chosen: readonly string[], index: number): T[] {
  const taken = new Set(chosen.slice(0, index).filter((id) => id.length > 0));
  const current = chosen[index] ?? "";
  return options.filter((option) => option.id === current || !taken.has(option.id));
}

export function chooseOrganisationSlot(chosen: readonly string[], index: number, value: string, count = MENTOR_PROGRAM_ORGANISATION_COUNT): string[] {
  const next = Array.from({ length: count }, (_, slot) => (slot === index ? value : (chosen[slot] ?? "")));
  return next.map((id, slot) => {
    if (!id || slot <= index) {
      return id;
    }
    return next.slice(0, slot).includes(id) ? "" : id;
  });
}
