"use server";

import { revalidatePath } from "next/cache";

import { updateOwnProfile } from "@/lib/account/profile";
import { getCurrentUser } from "@/lib/auth/session";

export type ProfileFormState = {
  formError?: string;
  fieldErrors?: Record<string, string[]>;
  saved?: boolean;
};

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function updateProfileAction(_state: ProfileFormState | undefined, formData: FormData): Promise<ProfileFormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { formError: "Sign in again to update your profile." };
  }
  const result = await updateOwnProfile(user.id, {
    firstName: text(formData, "firstName"),
    lastName: text(formData, "lastName"),
    email: text(formData, "email"),
    niatId: text(formData, "niatId"),
    universityName: text(formData, "universityName"),
    batch: text(formData, "batch"),
    mobileNumber: text(formData, "mobileNumber"),
    githubUsername: text(formData, "githubUsername"),
    employeeId: text(formData, "employeeId"),
    universityId: text(formData, "universityId"),
    batchId: text(formData, "batchId"),
    emailOtp: text(formData, "otp"),
  });
  if (!result.ok) {
    return { formError: result.formError, fieldErrors: result.fieldErrors };
  }
  revalidatePath("/superadmin", "layout");
  revalidatePath("/student", "layout");
  revalidatePath("/mentor", "layout");
  return { saved: true };
}
