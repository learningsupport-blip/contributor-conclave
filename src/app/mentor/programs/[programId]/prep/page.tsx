import { notFound } from "next/navigation";

import { submitMentorPrepAction } from "@/app/actions/prep";
import { PrepForm } from "@/components/prep/prep-form";
import { MentorSection } from "@/components/mentor/section";
import { requireMentor } from "@/lib/auth/authorization";
import { getMentorPrep } from "@/lib/prep/submissions";

export const metadata = { title: "Pre Month Prep" };

export default async function MentorPrepPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const mentor = await requireMentor();
  const board = await getMentorPrep(mentor.id, programId);
  if (!board) {
    notFound();
  }

  return (
    <MentorSection title="Pre Month Prep" description={`${board.programName}. Submit one pull request from the month before this program to open the first sprint.`}>
      <PrepForm board={board} action={submitMentorPrepAction} />
    </MentorSection>
  );
}
