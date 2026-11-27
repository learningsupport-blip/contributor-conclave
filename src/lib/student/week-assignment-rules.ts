/** A pull request counts for a week of the sprint that contains today, including an earlier week of that same sprint. */
export function weekAssignmentError(input: {
  raisedOn: string;
  sprintStartsOn: string;
  sprintEndsOn: string;
  today: string;
}): string | null {
  if (input.today < input.sprintStartsOn) {
    return "This sprint has not started.";
  }
  if (input.today > input.sprintEndsOn) {
    return "You cannot add a pull request to a previous sprint.";
  }
  if (input.raisedOn < input.sprintStartsOn) {
    return "This pull request was raised before this sprint started.";
  }
  if (input.raisedOn > input.today) {
    return "This pull request was raised after today.";
  }
  return null;
}
