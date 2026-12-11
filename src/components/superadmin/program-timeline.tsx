"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { updateProgramAction, updateProgramSprintAction } from "@/app/actions/programs";
import { SubmitButton } from "@/components/auth/submit-button";
import { OrganisationChoices } from "@/components/superadmin/organisation-choices";
import { ProductChoices } from "@/components/superadmin/product-choices";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { parseIsoDate, prepWindow, programDurationLabel } from "@/lib/superadmin/program-schedule";
import type { ProgramMonthRecord, ProgramTimeline as ProgramTimelineData } from "@/lib/superadmin/programs";

function FormError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}

export function CalculatedMonths({ start, end }: { start: string; end: string }) {
  const parsedStart = parseIsoDate(start);
  const parsedEnd = parseIsoDate(end);
  const duration = parsedStart && parsedEnd ? programDurationLabel(parsedStart, parsedEnd) : "";
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Duration</p>
      <p className={controlClass}>{duration}</p>
    </div>
  );
}

function SprintNameEditor({
  programId,
  month,
  startEditing = false,
  onEditAgain,
}: {
  programId: string;
  month: ProgramMonthRecord;
  startEditing?: boolean;
  onEditAgain: () => void;
}) {
  const baseId = useId();
  const [editing, setEditing] = useState(startEditing);
  const [state, formAction, pending] = useActionState(updateProgramSprintAction, undefined);
  const showForm = editing && !state?.saved;
  if (!showForm) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border border-dotted border-ink/40 px-4 py-4 dark:border-paper/40">
        <p className="text-lg font-medium">Sprint Name : {month.sprintName}</p>
        <button
          type="button"
          onClick={() => {
            if (state?.saved) {
              onEditAgain();
              return;
            }
            setEditing(true);
          }}
          className={`inline-flex h-10 items-center border border-ink px-4 text-sm font-medium dark:border-paper ${buttonCorners} ${focusRing}`}
        >
          Edit
        </button>
      </div>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={month.id} />
      <input type="hidden" name="monthlyPullRequests" value={String(month.monthlyPullRequests)} />
      <input type="hidden" name="weeklyPullRequests" value={String(month.weeklyPullRequests)} />
      <input type="hidden" name="mentorMonthlyPullRequests" value={String(month.mentorMonthlyPullRequests)} />
      <input type="hidden" name="mentorWeeklyPullRequests" value={String(month.mentorWeeklyPullRequests)} />
      <TextField
        id={`${baseId}-name`}
        name="sprintName"
        label="Sprint name"
        required
        autoComplete="off"
        defaultValue={month.sprintName}
        errors={state?.fieldErrors?.sprintName}
      />
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save Sprint Name
        </SubmitButton>
      </div>
    </form>
  );
}

function SprintName({ programId, month }: { programId: string; month: ProgramMonthRecord }) {
  const [generation, setGeneration] = useState(0);
  const [startEditing, setStartEditing] = useState(false);
  return (
    <SprintNameEditor
      key={`${month.sprintName}:${generation}`}
      programId={programId}
      month={month}
      startEditing={startEditing}
      onEditAgain={() => {
        setStartEditing(true);
        setGeneration((current) => current + 1);
      }}
    />
  );
}

export function SprintDesigner({ programId, month }: { programId: string; month: ProgramMonthRecord }) {
  return (
    <article className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <div className={`grid items-start gap-6 ${month.weeks.length > 0 ? "md:grid-cols-2" : ""}`}>
        <SprintName programId={programId} month={month} />
        {month.weeks.length > 0 ? (
          <ol className="grid grid-cols-2 gap-3">
            {month.weeks.map((week) => (
              <li key={week.weekNumber} className="border border-dashed border-ink/30 px-3 py-3 text-base dark:border-paper/30">
                <p className="font-medium">Week {week.weekNumber}</p>
                <p className="mt-1 text-ink/70 dark:text-paper/70">{week.label}</p>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <li>
          <Link
            href={`/superadmin/programs/${programId}/months/${month.id}/qualify`}
            className={`flex min-h-36 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-5 py-6 text-center dark:border-paper/40 ${buttonCorners} ${focusRing}`}
          >
            <span className="text-lg font-medium">Sprint qualify</span>
            <span className="text-sm text-ink/70 dark:text-paper/70">
              Students {month.monthlyPullRequests} · {month.weeklyPullRequests} each week
            </span>
            <span className="text-sm text-ink/70 dark:text-paper/70">
              Mentors {month.mentorMonthlyPullRequests} · {month.mentorWeeklyPullRequests} each week
            </span>
          </Link>
        </li>
        <li>
          <Link
            href={`/superadmin/programs/${programId}/months/${month.id}/sessions`}
            className={`flex min-h-36 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-5 py-6 text-center dark:border-paper/40 ${buttonCorners} ${focusRing}`}
          >
            <span className="text-lg font-medium">Pods Management</span>
            <span className="text-sm text-ink/70 dark:text-paper/70">
              {month.sessions.filter((session) => session.audience === "ORGANISATION").length} organisation sessions
            </span>
          </Link>
        </li>
      </ol>
    </article>
  );
}

export function SprintQualify({ programId, month }: { programId: string; month: ProgramMonthRecord }) {
  const baseId = useId();
  const [state, formAction, pending] = useActionState(updateProgramSprintAction, undefined);

  return (
    <article className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <h2 className="text-lg font-medium">Sprint qualify</h2>
      <form
        key={`${month.sprintName}:${month.monthlyPullRequests}:${month.weeklyPullRequests}:${month.mentorMonthlyPullRequests}:${month.mentorWeeklyPullRequests}`}
        action={formAction}
        className="mt-4 flex flex-col gap-6"
      >
        <input type="hidden" name="programId" value={programId} />
        <input type="hidden" name="monthId" value={month.id} />
        <input type="hidden" name="sprintName" value={month.sprintName} />
        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-medium">Students</legend>
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Students aim for the weekly number by the end of each week. Pull requests missed in a week still count when they are submitted before this sprint ends. The monthly number is what qualifies them for the next sprint.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id={`${baseId}-month-prs`}
              name="monthlyPullRequests"
              type="number"
              inputMode="numeric"
              label="Pull requests to qualify"
              required
              defaultValue={String(month.monthlyPullRequests)}
              errors={state?.fieldErrors?.monthlyPullRequests}
            />
            <TextField
              id={`${baseId}-week-prs`}
              name="weeklyPullRequests"
              type="number"
              inputMode="numeric"
              label="Pull requests each week"
              required
              defaultValue={String(month.weeklyPullRequests)}
              errors={state?.fieldErrors?.weeklyPullRequests}
            />
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-medium">Mentors</legend>
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Mentors who enroll in this program aim for the weekly number by the end of each week. The monthly number is what qualifies them for the sprint.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id={`${baseId}-mentor-month-prs`}
              name="mentorMonthlyPullRequests"
              type="number"
              inputMode="numeric"
              label="Pull requests to qualify"
              required
              defaultValue={String(month.mentorMonthlyPullRequests)}
              errors={state?.fieldErrors?.mentorMonthlyPullRequests}
            />
            <TextField
              id={`${baseId}-mentor-week-prs`}
              name="mentorWeeklyPullRequests"
              type="number"
              inputMode="numeric"
              label="Pull requests each week"
              required
              defaultValue={String(month.mentorWeeklyPullRequests)}
              errors={state?.fieldErrors?.mentorWeeklyPullRequests}
            />
          </div>
        </fieldset>
        {state?.saved ? <p className="text-sm text-ink/70 dark:text-paper/70">Saved.</p> : null}
        <FormError message={state?.formError} />
        <div>
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save qualification
          </SubmitButton>
        </div>
      </form>
    </article>
  );
}

function monthStartsOn(month: ProgramMonthRecord): string | null {
  return month.weeks[0]?.startsOn ?? null;
}

export function ProgramTimeline({
  program,
  products,
  organisations,
  today,
}: {
  program: ProgramTimelineData;
  products: { id: string; name: string }[];
  organisations: { id: string; name: string; program?: string }[];
  today: string;
}) {
  const comingUpId = program.months.find((month) => {
    const startsOn = monthStartsOn(month);
    return startsOn !== null && today < startsOn;
  })?.id;
  return (
    <div className="flex flex-col gap-8">
      <ProgramDetails
        key={`${program.startsOn}:${program.endsOn}:${program.name}:${program.months.length}:${program.organisationIds.join(",")}`}
        program={program}
        products={products}
        organisations={organisations}
        comingUpId={comingUpId ?? null}
      />
    </div>
  );
}

function ProgramDetails({
  program,
  products,
  organisations,
  comingUpId,
}: {
  program: ProgramTimelineData;
  products: { id: string; name: string }[];
  organisations: { id: string; name: string }[];
  comingUpId: string | null;
}) {
  const nameId = useId();
  const startId = useId();
  const endId = useId();
  const selected = new Set(program.productIds);
  const linkedOrganisations = new Set(program.organisationIds);
  const [start, setStart] = useState(program.startsOn);
  const [end, setEnd] = useState(program.endsOn);
  const prepStart = parseIsoDate(start);
  const prepLabel = prepStart ? prepWindow(prepStart).rangeLabel : null;
  const [state, formAction, pending] = useActionState(updateProgramAction, undefined);

  return (
    <section className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <form id="program-details" action={formAction} className="flex flex-col gap-5">
        <input type="hidden" name="programId" value={program.id} />
        <div className="grid items-stretch gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-5">
            <TextField id={nameId} name="name" label="Program Name" required autoComplete="off" defaultValue={program.name} errors={state?.fieldErrors?.name} />
            <div className="grid grid-cols-3 gap-4">
              <TextField
                id={startId}
                name="startsOn"
                type="date"
                label="Program start date"
                required
                value={start}
                onChange={setStart}
                errors={state?.fieldErrors?.startsOn}
              />
              <TextField
                id={endId}
                name="endsOn"
                type="date"
                label="Program end date"
                required
                value={end}
                onChange={setEnd}
                errors={state?.fieldErrors?.endsOn}
              />
              <CalculatedMonths start={start} end={end} />
            </div>
          </div>
          <Link
            href={`/superadmin/programs/${program.id}/enrollment`}
            className={`flex h-full min-h-48 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-5 py-6 text-center dark:border-paper/40 ${buttonCorners} ${focusRing}`}
          >
            <span className="text-lg font-medium">Program Enrollment</span>
            <span className="text-sm text-ink/70 dark:text-paper/70">See who is enrolled, enroll someone, or remove them from this program.</span>
          </Link>
        </div>
        <ProductChoices products={products} selected={selected} errors={state?.fieldErrors?.productIds} />
        <OrganisationChoices
          formId="program-details"
          programId={program.id}
          limit={program.linkedOrganisationLimit}
          organisations={organisations}
          selected={linkedOrganisations}
          errors={state?.fieldErrors?.organisationIds}
        />
        {state?.saved ? <p className="text-sm text-ink/70 dark:text-paper/70">Saved.</p> : null}
        <FormError message={state?.formError} />
        {program.timelineError ? <FormError message={program.timelineError} /> : null}
        {program.months.length > 0 ? (
          <ol className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {prepLabel ? (
              <li>
                <div className="flex min-h-40 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-5 py-6 text-center dark:border-paper/40">
                  <span className="text-lg font-medium">Pre Month Prep</span>
                  <span className="text-sm text-ink/70 dark:text-paper/70">{prepLabel}</span>
                  <span className="text-sm text-ink/70 dark:text-paper/70">Optional. Completing it brings additional benefits.</span>
                </div>
              </li>
            ) : null}
            {program.months.map((month) => (
              <li key={month.id}>
                <Link
                  href={`/superadmin/programs/${program.id}/months/${month.id}`}
                  className={`flex min-h-40 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-5 py-6 text-center dark:border-paper/40 ${buttonCorners} ${focusRing}`}
                >
                  {month.id === comingUpId ? <span className="text-xs font-medium tracking-wide text-ink/70 dark:text-paper/70">Coming up</span> : null}
                  <span className="text-lg font-medium">Month {month.monthNumber}</span>
                  <span className="text-sm text-ink/70 dark:text-paper/70">{month.sprintName}</span>
                  {month.rangeLabel ? <span className="text-sm text-ink/70 dark:text-paper/70">{month.rangeLabel}</span> : null}
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="flex justify-end">
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
