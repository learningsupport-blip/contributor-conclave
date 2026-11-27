import { redirect } from "next/navigation";

export default function StudentPullRequestsRedirect() {
  redirect("/superadmin/pull-requests");
}
