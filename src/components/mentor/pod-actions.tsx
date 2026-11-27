"use client";

import { useRef } from "react";

import { buttonCorners, focusRing } from "@/components/ui/styles";

type PodStudent = {
  enrollmentId: string;
  name: string;
  batch: string | null;
  university: string | null;
};

const solidButton = `inline-flex h-10 shrink-0 items-center justify-center border border-ink bg-ink px-4 text-sm font-medium whitespace-nowrap text-paper dark:border-paper dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`;
const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 dark:border-paper/15 dark:bg-ink dark:text-paper";

function studentDetail(student: PodStudent): string {
  return [student.batch, student.university].filter((value): value is string => Boolean(value)).join(" · ");
}

export function PodActions({
  podId,
  podName,
  discordUrl,
  students,
}: {
  podId: string;
  podName: string;
  discordUrl: string | null;
  students: PodStudent[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <div className="flex shrink-0 flex-wrap justify-end gap-2">
      <button type="button" className={solidButton} onClick={() => dialogRef.current?.showModal()}>
        Assigned Student
      </button>
      {discordUrl ? (
        <a href={discordUrl} target="_blank" rel="noreferrer" className={solidButton}>
          Discord channel
        </a>
      ) : null}
      <dialog ref={dialogRef} aria-labelledby={`${podId}-students`} className={dialogClass}>
        <h3 id={`${podId}-students`} className="text-lg font-medium">
          Assigned students
        </h3>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">Students a super admin placed in {podName}.</p>
        {students.length === 0 ? (
          <p className="mt-4 text-sm text-ink/70 dark:text-paper/70">No students are in this pod yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {students.map((student) => {
              const detail = studentDetail(student);
              return (
                <li key={student.enrollmentId} className="border-t border-ink/10 pt-3 dark:border-paper/10">
                  <p className="font-medium">{student.name}</p>
                  {detail ? <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{detail}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-5">
          <button type="button" className={solidButton} onClick={() => dialogRef.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
