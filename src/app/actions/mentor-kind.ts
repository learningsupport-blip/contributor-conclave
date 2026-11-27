"use server";

import { revalidatePath } from "next/cache";

import type { OrganisationFormState } from "@/app/actions/superadmin";
import { requireScreen } from "@/lib/auth/authorization";
import { setMentorKind } from "@/lib/superadmin/mentors";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function setMentorKindAction(
  _state: OrganisationFormState | undefined,
  formData: FormData,
): Promise<OrganisationFormState> {
  const actor = await requireScreen("mentors");
  const kind = text(formData, "kind");
  const mentorKind = kind === "EXTERNAL_GSOC" || kind === "EX_GSOC" ? kind : "GSOC";
  const result = await setMentorKind(actor.id, text(formData, "userId"), mentorKind);
  if (!result.ok) {
    return { formError: result.message };
  }
  revalidatePath("/superadmin/mentors");
  revalidatePath("/superadmin/programs");
  return { saved: true };
}
