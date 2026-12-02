export type ProfileDraft = {
  firstName: string;
  lastName: string;
  email: string;
  niatId: string;
  universityName: string;
  batch: string;
  mobileNumber: string;
  githubUsername: string;
  employeeId: string;
};

export function profileDraft(values: {
  firstName: string;
  lastName: string;
  email: string;
  niatId?: string;
  universityName?: string;
  batch?: string;
  mobileNumber?: string;
  githubUsername?: string;
  employeeId?: string;
}): ProfileDraft {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email,
    niatId: values.niatId ?? "",
    universityName: values.universityName ?? "",
    batch: values.batch ?? "",
    mobileNumber: values.mobileNumber ?? "",
    githubUsername: values.githubUsername ?? "",
    employeeId: values.employeeId ?? "",
  };
}

export function profileDraftKeys(flags: { showStudent: boolean; showMentor: boolean }): (keyof ProfileDraft)[] {
  const keys: (keyof ProfileDraft)[] = ["firstName", "lastName", "email"];
  if (flags.showStudent) {
    keys.push("niatId", "universityName", "batch", "mobileNumber", "githubUsername");
  }
  if (flags.showMentor) {
    keys.push("employeeId", "mobileNumber", "githubUsername");
  }
  return keys;
}

export function profileDraftChanged(baseline: ProfileDraft, draft: ProfileDraft, keys: readonly (keyof ProfileDraft)[]): boolean {
  return keys.some((key) => baseline[key] !== draft[key]);
}
