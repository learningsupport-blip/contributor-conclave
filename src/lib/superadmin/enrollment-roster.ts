export type RosterPerson = {
  name: string;
  email: string;
  primaryName?: string | null;
  secondaryName?: string | null;
};

export function enrollmentListScrolls(count: number): boolean {
  return count > 10;
}

export function matchingRoster<T extends RosterPerson>(people: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return people;
  }
  return people.filter((person) =>
    [person.name, person.email, person.primaryName ?? "", person.secondaryName ?? ""].some((value) => value.toLowerCase().includes(needle)),
  );
}
