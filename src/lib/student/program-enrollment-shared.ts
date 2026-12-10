export const enrollmentGuidelines = [
  "You follow this program from its start date through its end date.",
  "Each week has a pull-request pace. A week you miss still counts when you submit before that sprint ends.",
  "The monthly total on your primary organisation is what qualifies you for the next sprint.",
  "After you enroll, you choose one primary organisation and one secondary organisation. Both must be approved for GSOC.",
  "Submit the weekly pull requests for each month to your primary organisation or your secondary organisation.",
  "If you do not follow these guidelines, you will not graduate in the sprint and the system will remove you from the program.",
];

export type ProgramOffer = {
  id: string;
  name: string;
  spanLabel: string;
  active: boolean;
};

export type OrganisationChoice = {
  programId: string;
  programName: string;
  organisations: { id: string; name: string; repositoryUrl: string }[];
};

export type OrganisationRoleName = "PRIMARY" | "SECONDARY";

/** Search matches the organisation name. The organisation already used in the other field is omitted. */
export function searchableOrganisationOptions<T extends { id: string; name: string }>(
  organisations: readonly T[],
  query: string,
  takenId: string,
): T[] {
  const needle = query.trim().toLowerCase();
  return organisations.filter((organisation) => {
    if (takenId.length > 0 && organisation.id === takenId) {
      return false;
    }
    return needle.length === 0 || organisation.name.toLowerCase().includes(needle);
  });
}

export function mergeRate(raised: number, merged: number): number {
  if (raised <= 0 || merged <= 0) {
    return 0;
  }
  return Math.round((merged / raised) * 100);
}

/** The February sprint ending, a program switch, or a student switch opens reselection. */
export function reselectionIsOpen(input: {
  februaryEndsOn: string | null;
  today: string;
  programOpen: boolean;
  enrollmentOpen: boolean;
}): boolean {
  if (input.programOpen || input.enrollmentOpen) {
    return true;
  }
  return input.februaryEndsOn !== null && input.today > input.februaryEndsOn;
}
