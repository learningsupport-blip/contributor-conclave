import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { redirectToSignedOut } from "@/lib/auth/authorization";
import { getCurrentUser } from "@/lib/auth/session";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return redirectToSignedOut();
  }
  if (user.role !== "SUPERADMIN" && !(user.screens && user.screens.length > 0)) {
    redirect("/forbidden");
  }

  return <WorkspaceShell>{children}</WorkspaceShell>;
}
