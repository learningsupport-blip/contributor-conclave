"use client";

import { useActionState } from "react";

import { saveDirectedSessionAction, savePodSessionAction, saveProgramPodAction, saveSessionRecordingAction } from "@/app/actions/program-pods";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { TextField } from "@/components/ui/text-field";
import { focusRing } from "@/components/ui/styles";
import type { SprintEnrollment } from "@/lib/superadmin/program-pods";
import type { SessionMentorOption } from "@/lib/superadmin/program-sessions";
import type { ProgramPodRecord, ProgramSessionRecord } from "@/lib/superadmin/programs";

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

function Checks({ name, options }: { name: string; options: { id: string; label: string; detail?: string }[] }) {
  if (options.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">Nothing is available for this choice yet.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {options.map((option) => (
        <label key={option.id} className="flex items-start gap-2 text-sm">
          <input type="checkbox" name={name} value={option.id} className={`mt-0.5 size-4 ${focusRing}`} />
          <span>
            {option.label}
            {option.detail ? <span className="block text-ink/70 dark:text-paper/70">{option.detail}</span> : null}
          </span>
        </label>
      ))}
    </div>
  );
}

export function SprintExtras({
  programId,
  monthId,
  pods,
  sessions,
  mentors,
  enrollments,
  organisations,
}: {
  programId: string;
  monthId: string;
  pods: ProgramPodRecord[];
  sessions: ProgramSessionRecord[];
  mentors: SessionMentorOption[];
  enrollments: SprintEnrollment[];
  organisations: { id: string; name: string }[];
}) {
  const gsocMentors = mentors.filter((mentor) => mentor.kind === "GSOC");
  const externalMentors = mentors.filter((mentor) => mentor.kind === "EXTERNAL_GSOC");
  const guidanceMentors = mentors.filter((mentor) => mentor.kind === "GSOC" || mentor.kind === "EX_GSOC");

  return (
    <div className="mt-8 flex flex-col gap-6">
      <section>
        <h3 className="text-sm font-medium">Pods</h3>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
          Name a pod for an organisation, assign one GSOC mentor, and enroll students whose primary organisation is that organisation.
        </p>
        {pods.map((pod) => (
          <p key={pod.id} className="mt-3 text-sm">
            {pod.name}
            <span className="text-ink/70 dark:text-paper/70"> · {pod.mentorName} · {pod.enrollmentIds.length} students</span>
          </p>
        ))}
        <PodForm programId={programId} monthId={monthId} organisations={organisations} mentors={gsocMentors} enrollments={enrollments} />
        {pods.map((pod) => (
          <PodSessionForm key={`${pod.id}-session`} programId={programId} monthId={monthId} pod={pod} mentors={externalMentors} />
        ))}
      </section>
      <section>
        <h3 className="text-sm font-medium">Student sessions</h3>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
          Create an individual session with one GSOC or Ex GSOC mentor, or a group session with a GSOC mentor. Any sprint can be used.
        </p>
        <DirectedForm programId={programId} monthId={monthId} audience="INDIVIDUAL" mentors={guidanceMentors} enrollments={enrollments} />
        <DirectedForm programId={programId} monthId={monthId} audience="GROUP" mentors={gsocMentors} enrollments={enrollments} />
      </section>
      {sessions.length > 0 ? (
        <section>
          <h3 className="text-sm font-medium">Recording links</h3>
          <ul className="mt-3 flex flex-col gap-3">
            {sessions.map((session) => (
              <li key={session.id}>
                <RecordingForm programId={programId} monthId={monthId} session={session} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function PodForm({
  programId,
  monthId,
  organisations,
  mentors,
  enrollments,
}: {
  programId: string;
  monthId: string;
  organisations: { id: string; name: string }[];
  mentors: SessionMentorOption[];
  enrollments: SprintEnrollment[];
}) {
  const [state, action, pending] = useActionState(saveProgramPodAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="mt-4 flex flex-col gap-3 border border-dashed border-ink/30 p-4 dark:border-paper/30">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <TextField id={`${monthId}-pod-name`} name="name" label="Pod name" autoComplete="off" errors={state?.fieldErrors?.name} />
      <label className="flex flex-col gap-1 text-sm">
        Organisation
        <select name="organisationId" className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`} defaultValue="">
          <option value="">Choose an organisation</option>
          {organisations.map((organisation) => (
            <option key={organisation.id} value={organisation.id}>
              {organisation.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        GSOC mentor
        <select name="mentorId" className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`} defaultValue="">
          <option value="">Choose a mentor</option>
          {mentors.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>
              {mentor.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Students</legend>
        <div className="mt-2">
          <Checks name="enrollmentIds" options={enrollments.map((enrollment) => ({ id: enrollment.id, label: enrollment.name }))} />
        </div>
      </fieldset>
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Create pod
        </SubmitButton>
      </div>
    </form>
  );
}

function PodSessionForm({ programId, monthId, pod, mentors }: { programId: string; monthId: string; pod: ProgramPodRecord; mentors: SessionMentorOption[] }) {
  const [state, action, pending] = useActionState(savePodSessionAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="mt-4 flex flex-col gap-3 border border-dashed border-ink/30 p-4 dark:border-paper/30">
      <p className="text-sm font-medium">Session for {pod.name}</p>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="podId" value={pod.id} />
      <TextField id={`${pod.id}-name`} name="name" label="Session name" required autoComplete="off" />
      <TextField id={`${pod.id}-time`} name="startsAt" type="datetime-local" label="Session time" required />
      <TextField id={`${pod.id}-link`} name="meetingUrl" type="url" label="Meeting link" required autoComplete="off" />
      <fieldset>
        <legend className="text-sm font-medium">External GSOC mentors</legend>
        <div className="mt-2">
          <Checks name="mentorIds" options={mentors.map((mentor) => ({ id: mentor.id, label: mentor.name }))} />
        </div>
      </fieldset>
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Schedule pod session
        </SubmitButton>
      </div>
    </form>
  );
}

function DirectedForm({
  programId,
  monthId,
  audience,
  mentors,
  enrollments,
}: {
  programId: string;
  monthId: string;
  audience: "INDIVIDUAL" | "GROUP";
  mentors: SessionMentorOption[];
  enrollments: SprintEnrollment[];
}) {
  const [state, action, pending] = useActionState(saveDirectedSessionAction, undefined as OrganisationFormState | undefined);
  const individual = audience === "INDIVIDUAL";
  return (
    <form action={action} className="mt-4 flex flex-col gap-3 border border-dashed border-ink/30 p-4 dark:border-paper/30">
      <p className="text-sm font-medium">{individual ? "Individual or Ex GSOC session" : "Group session"}</p>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="audience" value={audience} />
      <TextField id={`${monthId}-${audience}-name`} name="name" label="Session name" required autoComplete="off" />
      <TextField id={`${monthId}-${audience}-time`} name="startsAt" type="datetime-local" label="Session time" required />
      <TextField id={`${monthId}-${audience}-link`} name="meetingUrl" type="url" label="Meeting link" required autoComplete="off" />
      <fieldset>
        <legend className="text-sm font-medium">{individual ? "Mentor" : "GSOC mentors"}</legend>
        <div className="mt-2">
          <Checks name="mentorIds" options={mentors.map((mentor) => ({ id: mentor.id, label: mentor.name, detail: mentor.kind === "EX_GSOC" ? "Ex GSOC contributor" : "GSOC mentor" }))} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-medium">{individual ? "Student" : "Students"}</legend>
        <div className="mt-2">
          <Checks name="enrollmentIds" options={enrollments.map((enrollment) => ({ id: enrollment.id, label: enrollment.name }))} />
        </div>
      </fieldset>
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          {individual ? "Schedule session" : "Schedule group session"}
        </SubmitButton>
      </div>
    </form>
  );
}

function RecordingForm({ programId, monthId, session }: { programId: string; monthId: string; session: ProgramSessionRecord }) {
  const [state, action, pending] = useActionState(saveSessionRecordingAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="sessionId" value={session.id} />
      <TextField id={`${session.id}-recording`} name="recordingUrl" type="url" label={`${session.name} recording`} autoComplete="off" defaultValue={session.recordingUrl ?? ""} />
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save recording
        </SubmitButton>
      </div>
    </form>
  );
}
