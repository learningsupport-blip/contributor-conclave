export type ProfileDraft = {
  firstName: string;
  lastName: string;
  email: string;
  niatId: string;
  universityName: string;
  universityId: string;
  batch: string;
  batchId: string;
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
  universityId?: string;
  batch?: string;
  batchId?: string;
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
    universityId: values.universityId ?? "",
    batch: values.batch ?? "",
    batchId: values.batchId ?? "",
    mobileNumber: values.mobileNumber ?? "",
    githubUsername: values.githubUsername ?? "",
    employeeId: values.employeeId ?? "",
  };
}

export function profileDraftKeys(flags: { showStudent: boolean; showMentor: boolean; niatCampus?: boolean }): (keyof ProfileDraft)[] {
  const keys: (keyof ProfileDraft)[] = ["firstName", "lastName", "email"];
  if (flags.showStudent) {
    keys.push("niatId", "mobileNumber", "githubUsername");
    if (flags.niatCampus) {
      keys.push("universityId", "batchId");
    } else {
      keys.push("universityName", "batch");
    }
  }
  if (flags.showMentor) {
    keys.push("employeeId", "mobileNumber", "githubUsername");
  }
  return keys;
}

export function profileDraftChanged(baseline: ProfileDraft, draft: ProfileDraft, keys: readonly (keyof ProfileDraft)[]): boolean {
  return keys.some((key) => baseline[key] !== draft[key]);
}
