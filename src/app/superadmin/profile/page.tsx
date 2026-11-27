import { ProfileForm } from "@/components/account/profile-form";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";

export const metadata = { title: "Profile" };

export default async function SuperAdminProfilePage() {
  const actor = await requireScreen("profile");

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title="Profile" description="Update the name and email on your account." />
      <ProfileForm
        values={{
          firstName: actor.firstName,
          lastName: actor.lastName,
          email: actor.email,
          showStudent: false,
          showMentor: false,
        }}
      />
    </main>
  );
}
