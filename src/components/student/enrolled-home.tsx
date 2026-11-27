import Link from "next/link";

import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { EnrolledProgram } from "@/lib/student/programs";

const cardAction = `inline-flex h-11 w-fit items-center bg-moss-100 px-5 text-sm font-medium text-ink ${buttonCorners} ${focusRing}`;

function ProgramCard({ title, detail, description, href, action, active }: { title: string; detail: string; description: string; href: string; action: string; active: boolean }) {
  return (
    <article className="flex min-h-64 flex-col justify-between gap-8 bg-moss-900 p-6 text-paper sm:p-7">
      <div className="max-w-md">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 text-sm text-paper/80">{detail}</p>
        <p className="mt-3 text-sm leading-6 text-paper/80">{active ? description : "Inactive"}</p>
      </div>
      {active ? (
        <Link href={href} className={cardAction}>
          {action}
        </Link>
      ) : (
        <p className="text-sm font-medium">Inactive</p>
      )}
    </article>
  );
}

export function EnrolledHome({ programs }: { programs: EnrolledProgram[] }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Your programs</h1>
      <section className="bg-ink p-4 text-paper sm:p-5" aria-labelledby="upcoming-session">
        <h2 id="upcoming-session" className="text-sm font-medium">
          Upcoming session
        </h2>
        <div className="mt-3 border border-paper/20 p-4">
          <p className="text-sm text-paper/75">No session is scheduled.</p>
        </div>
      </section>
      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {programs.map((program) => (
          <li key={program.id}>
            <ProgramCard
              title={program.name}
              detail={program.spanLabel}
              description={`${program.gPoints} G-points from merged pull requests. Follow the scheduled timeline to get the best outcome from this program.`}
              href={`/student/programs/${program.id}`}
              action="View Sprint Sequence →"
              active={program.active}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
