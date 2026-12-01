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
    <MentorSection title="Pre Month Prep" description={`${board.programName}. This step is optional. Submit a pull request from the month before this program if you have one. Completing Pre Month Prep brings additional benefits.`}>
      <PrepForm board={board} action={submitMentorPrepAction} />
    </MentorSection>
  );
}
