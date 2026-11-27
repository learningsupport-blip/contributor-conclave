import { redirect } from "next/navigation";

export default async function WeekSessionsPage({
  params,
}: {
  params: Promise<{ programId: string; monthId: string; weekNumber: string }>;
}) {
  const { programId, monthId } = await params;
  redirect(`/superadmin/programs/${programId}/months/${monthId}/sessions`);
}
