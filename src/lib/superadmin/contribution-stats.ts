export function contributionStatsLabel(input: { raised: number; merged: number; closed: number }): string {
  return `${input.raised} Raised ${input.merged} merged ${input.closed} closed`;
}
