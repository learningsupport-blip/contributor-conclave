import { MentorProfileCompletionForm } from "@/components/mentor/profile-completion-form";
import { focusRing } from "@/components/ui/styles";
import { requireMentor } from "@/lib/auth/authorization";
import { mentorProfileGate } from "@/lib/mentor/profile-completion";

export const metadata = { title: "Profile Completion" };

export default async function MentorProfileCompletionPage() {
  const user = await requireMentor();
  const gate = await mentorProfileGate(user.id);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
        Profile Completion
      </h1>
      <p className="text-sm text-ink/75 dark:text-paper/75">
        Add the employee ID, GitHub username, and mobile number for your mentor account.
      </p>
      <div className="border border-ink/15 p-6 sm:p-8 dark:border-paper/15">
        <MentorProfileCompletionForm employeeId={gate.employeeId} githubUsername={gate.githubUsername} />
      </div>
    </main>
  );
}
