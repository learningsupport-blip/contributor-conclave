import { ProfileCompletionForm } from "@/components/student/profile-completion-form";
import { focusRing } from "@/components/ui/styles";
import { requireStudent } from "@/lib/auth/authorization";
import { studentProfileGate } from "@/lib/student/profile-completion";

export const metadata = { title: "Profile Completion" };

export default async function ProfileCompletionPage() {
  const user = await requireStudent();
  const gate = await studentProfileGate(user.id);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
        Profile Completion
      </h1>
      <p className="text-sm text-ink/75 dark:text-paper/75">
        {gate.category === "NIAT"
          ? "Finish these details for your NIAT product. The campus and batch lists are the ones linked to that product."
          : gate.category === "NON_NIAT"
            ? "Add the mobile number and college name for your product."
            : "Add the mobile number for your account."}
      </p>
      <div className="border border-ink/15 p-6 sm:p-8 dark:border-paper/15">
        {gate.category ? <ProfileCompletionForm category={gate.category} campuses={gate.campuses} batches={gate.batches} /> : null}
      </div>
    </main>
  );
}
