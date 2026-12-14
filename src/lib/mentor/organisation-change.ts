/** Organisations that leave the mentor's set. Reordering the same ids archives nothing. */
export function departedMentorOrganisationIds(current: readonly string[], next: readonly string[]): string[] {
  const staying = new Set(next);
  return current.filter((id, index) => id.length > 0 && !staying.has(id) && current.indexOf(id) === index);
}
