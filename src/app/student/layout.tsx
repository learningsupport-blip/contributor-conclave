import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { enforcePageRole } from "@/lib/auth/authorization";
import { PROFILE_COMPLETION_PATH, studentProfileGate } from "@/lib/student/profile-completion";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await enforcePageRole("STUDENT");
  const path = (await headers()).get("x-cc-path") ?? "";
  const gate = await studentProfileGate(user.id);

  if (gate.required && !gate.complete && path.startsWith("/student") && path !== PROFILE_COMPLETION_PATH) {
    redirect(PROFILE_COMPLETION_PATH);
  }
  if ((!gate.required || gate.complete) && path === PROFILE_COMPLETION_PATH) {
    redirect("/student/overview");
  }

  return <WorkspaceShell>{children}</WorkspaceShell>;
}
