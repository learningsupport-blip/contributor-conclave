import { requireScreen } from "@/lib/auth/authorization";

export const metadata = { title: "Overview" };

export default async function SuperAdminPage() {
  await requireScreen("overview");

  return (
    <main>
      <h1 className="sr-only">Overview</h1>
    </main>
  );
}
