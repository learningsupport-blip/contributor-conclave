import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { enforcePageRole } from "@/lib/auth/authorization";
import { MENTOR_PROFILE_COMPLETION_PATH, mentorProfileGate } from "@/lib/mentor/profile-completion";

export default async function MentorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await enforcePageRole("MENTOR");
  const path = (await headers()).get("x-cc-path") ?? "";
  const gate = await mentorProfileGate(user.id);

  if (gate.required && !gate.complete && path.startsWith("/mentor") && path !== MENTOR_PROFILE_COMPLETION_PATH) {
    redirect(MENTOR_PROFILE_COMPLETION_PATH);
  }
  if ((!gate.required || gate.complete) && path === MENTOR_PROFILE_COMPLETION_PATH) {
    redirect("/mentor/programs");
  }

  return <WorkspaceShell>{children}</WorkspaceShell>;
}
