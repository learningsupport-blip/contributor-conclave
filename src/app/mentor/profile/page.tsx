import { ProfileForm } from "@/components/account/profile-form";
import { MentorSection } from "@/components/mentor/section";
import { ErrorState } from "@/components/ui/error-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { approvalLabel } from "@/lib/admin/labels";
import { requireMentor } from "@/lib/auth/authorization";
import { getMentorProfile } from "@/lib/mentor/directory";

export const metadata = { title: "Profile" };

export default async function MentorProfilePage() {
  const mentor = await requireMentor();
  const result = await getMentorProfile(mentor.id);

  if (!result.ok) {
    return (
      <MentorSection crumb="Profile" title="Profile" description="Update the details saved on your mentor account.">
        <ErrorState title="Profile unavailable" message={result.message} />
      </MentorSection>
    );
  }

  const profile = result.data;
  const approval = approvalLabel(profile.approvalStatus);

  return (
    <MentorSection crumb="Profile" title="Profile" description="Update the details saved on your mentor account.">
      <p className="flex items-center gap-2 text-sm">
        Approval <StatusBadge tone={approval.tone}>{approval.label}</StatusBadge>
      </p>
      <ProfileForm
        values={{
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
          employeeId: profile.employeeId ?? "",
          mobileNumber: profile.mobileNumber ?? "",
          githubUsername: profile.githubUsername ?? "",
          showStudent: false,
          showMentor: true,
        }}
      />
    </MentorSection>
  );
}
