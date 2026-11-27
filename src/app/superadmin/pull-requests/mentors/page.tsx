import { redirect } from "next/navigation";

export default function MentorPullRequestsRedirect() {
  redirect("/superadmin/pull-requests");
}
