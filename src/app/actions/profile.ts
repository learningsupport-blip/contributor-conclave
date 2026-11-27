"use server";

import { revalidatePath } from "next/cache";

import { updateOwnProfile } from "@/lib/account/profile";
import { getCurrentUser } from "@/lib/auth/session";

export type ProfileFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
  saved?: boolean;
};

export async function updateProfileAction(_state: ProfileFormState | undefined, formData: FormData): Promise<ProfileFormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { formError: "Sign in again to update your profile." };
  }
  const result = await updateOwnProfile(user.id, {
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    niatId: formData.get("niatId"),
    universityName: formData.get("universityName"),
    batch: formData.get("batch"),
    mobileNumber: formData.get("mobileNumber"),
    githubUsername: formData.get("githubUsername"),
    employeeId: formData.get("employeeId"),
  });
  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }
  revalidatePath("/superadmin", "layout");
  revalidatePath("/student", "layout");
  revalidatePath("/mentor", "layout");
  return { saved: true };
}
