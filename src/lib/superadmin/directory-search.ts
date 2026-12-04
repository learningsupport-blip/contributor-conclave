export function directoryMatches(query: string, values: readonly string[]): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return values.some((value) => value.toLowerCase().includes(needle));
}
