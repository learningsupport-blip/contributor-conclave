"use client";

import { useActionState, useId, useRef } from "react";

import {
  approveGsocOrganisationAction,
  approveListedOrganisationsAction,
  disapproveGsocOrganisationAction,
  disapproveListedOrganisationsAction,
  type OrganisationFormState,
} from "@/app/actions/superadmin";
import { Pager } from "@/components/admin/pager";
import { SubmitButton } from "@/components/auth/submit-button";
import { CreateCustomOrganisation, CustomOrganisationControls } from "@/components/superadmin/create-custom-organisation";
import { OrganisationGithubLink } from "@/components/superadmin/organisation-github-link";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { githubAccountUrlSchema } from "@/lib/superadmin/organisation-validation";

export type OrganisationStatusFilter = "" | "approved" | "disapproved";

function resourcesHref(page: number, query: string, status: OrganisationStatusFilter): string {
  const search = new URLSearchParams();
  if (query) {
    search.set("q", query);
  }
  if (status) {
    search.set("status", status);
  }
  if (page > 1) {
    search.set("page", String(page));
  }
  const value = search.toString();
  return value ? `/superadmin/resources?${value}` : "/superadmin/resources";
}

function FilterIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M4 5h16l-6.2 7.2V19l-3.6-1.8v-5L4 5z" />
    </svg>
  );
}

export type GsocOrganisationRow = {
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  imageBackground: string;
  technologies: string[];
  sourceTechnologies: string[];
  topics: string[];
  years: number[];
  websiteUrl: string;
  codeRepositoryUrl: string;
  projectsUrl: string;
  ideasUrl: string;
  guideUrl: string;
  projectCount: number;
  approved: boolean;
  id?: string | null;
  umbrella?: boolean;
  githubLinks?: string[];
};

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper text-ink backdrop:bg-ink/60 dark:border-paper/15 dark:bg-ink dark:text-paper";

function ChipList({ items, className }: { items: Array<string | number>; className: string }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {items.map((item) => (
        <li key={item} className={`px-2 py-1 text-xs font-medium ${className}`}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function DetailLink({ href, label }: { href: string; label: string }) {
  if (!href) {
    return null;
  }
  return (
    <div>
      <dt className="font-medium">{label}</dt>
      <dd className="mt-1 break-words">
        <a
          href={href}
          className={`underline underline-offset-4 ${focusRing}`}
          target="_blank"
          rel="noreferrer"
        >
          {href}
        </a>
      </dd>
    </div>
  );
}

function OrganisationMark({ organisation }: { organisation: GsocOrganisationRow }) {
  return (
    <div
      className="flex h-28 items-center justify-center border-b border-ink/10 px-4 dark:border-paper/10"
      style={organisation.imageBackground ? { backgroundColor: organisation.imageBackground } : undefined}
    >
      {organisation.imageUrl ? (
        <img src={organisation.imageUrl} alt="" className="max-h-20 max-w-full object-contain" />
      ) : (
        <span aria-hidden="true" className="text-2xl font-semibold tracking-tight">
          {organisation.name.slice(0, 1)}
        </span>
      )}
    </div>
  );
}

const cardAction = `inline-flex h-10 shrink-0 items-center justify-center border-2 border-ink px-2.5 text-sm font-medium whitespace-nowrap dark:border-paper ${buttonCorners} ${focusRing}`;

function hasGithubLink(url: string): boolean {
  return githubAccountUrlSchema.safeParse(url).success;
}

function Decision({ organisation }: { organisation: GsocOrganisationRow }) {
  if (organisation.approved) {
    return <DisapproveButton name={organisation.name} />;
  }
  return <ApproveButton name={organisation.name} githubUrl={organisation.codeRepositoryUrl} />;
}

function ApproveButton({ name, githubUrl }: { name: string; githubUrl: string }) {
  const [state, action, pending] = useActionState(submit, undefined);
  const ready = hasGithubLink(githubUrl);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    return approveGsocOrganisationAction(previous, formData);
  }

  return (
    <form action={action} className="contents">
      <input type="hidden" name="name" value={name} />
      <button
        type="submit"
        disabled={pending || !ready}
        aria-busy={pending}
        aria-label={`Approve ${name}`}
        className={`${cardAction} disabled:opacity-60`}
      >
        {pending ? "Approving…" : "Approve"}
      </button>
      {!ready ? (
        <p className="w-full basis-full text-center text-sm text-ink/70 dark:text-paper/70">Save a GitHub link before approving.</p>
      ) : null}
      {state?.formError ? <Alert message={state.formError} /> : null}
    </form>
  );
}

function DisapproveButton({ name }: { name: string }) {
  const [state, action, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    return disapproveGsocOrganisationAction(previous, formData);
  }

  return (
    <form action={action} className="contents">
      <input type="hidden" name="name" value={name} />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        aria-label={`Disapprove ${name}`}
        className={`${cardAction} disabled:opacity-60`}
      >
        {pending ? "Disapproving…" : "Disapproved"}
      </button>
      {state?.formError ? <Alert message={state.formError} /> : null}
    </form>
  );
}

function Alert({ message }: { message: string }) {
  return (
    <p role="alert" className="w-full basis-full text-center text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}

function BulkDecision({
  label,
  pendingLabel,
  message,
  query,
  status,
  disabled,
  action,
  quiet = false,
}: {
  label: string;
  pendingLabel: string;
  message: string;
  query: string;
  status: OrganisationStatusFilter;
  disabled: boolean;
  action: (state: OrganisationFormState | undefined, formData: FormData) => Promise<OrganisationFormState>;
  quiet?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, formAction, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await action(previous, formData);
    if (result.saved && !result.notice) {
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <>
      <button
        type="button"
        className={
          quiet
            ? `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/25 ${buttonCorners} ${focusRing}`
            : `inline-flex h-10 items-center justify-center bg-zinc-950 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`
        }
        disabled={disabled}
        onClick={() => dialogRef.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="fixed top-1/2 left-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 dark:border-paper/15 dark:bg-ink dark:text-paper"
      >
        <h2 id={titleId} className="text-xl font-semibold">
          {label}
        </h2>
        <form action={formAction} className="mt-4 flex flex-col gap-4">
          <input type="hidden" name="q" value={query} />
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <p>{message}</p>
          {state?.formError ? <Alert message={state.formError} /> : null}
          {state?.notice ? <p className="text-sm text-moss-800 dark:text-moss-200">{state.notice}</p> : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel={pendingLabel}>
              {label}
            </SubmitButton>
            <button
              type="button"
              className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function OrganisationCard({ organisation }: { organisation: GsocOrganisationRow }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  function openDetails() {
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }

  return (
    <li className="flex flex-col border border-ink/10 bg-paper shadow-sm dark:border-paper/10 dark:bg-ink">
      <div className="relative">
        <OrganisationMark organisation={organisation} />
        <div className="absolute top-2 right-2">
          <OrganisationGithubLink
            key={`${organisation.id ?? organisation.name}:${organisation.codeRepositoryUrl}:${organisation.umbrella ? "umbrella" : "single"}:${(organisation.githubLinks ?? []).join("|")}`}
            id={organisation.id}
            name={organisation.name}
            repositoryUrl={organisation.codeRepositoryUrl}
            umbrella={organisation.umbrella ?? false}
            githubLinks={organisation.githubLinks ?? []}
          />
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center gap-3 px-4 py-4 text-center">
        <p className="text-lg font-semibold">{organisation.name}</p>
        {organisation.years.length > 0 ? (
          <ChipList items={organisation.years} className="bg-moss-800 text-white dark:bg-moss-300 dark:text-moss-950" />
        ) : null}
        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className={cardAction}
            aria-label={`View details for ${organisation.name}`}
            onClick={openDetails}
          >
            View details
          </button>
          <Decision organisation={organisation} />
        </div>
        {organisation.category === "Custom" && organisation.id ? (
          <CustomOrganisationControls
            id={organisation.id}
            name={organisation.name}
            repositoryUrl={organisation.codeRepositoryUrl}
          />
        ) : null}
      </div>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <OrganisationMark organisation={organisation} />
        <div className="flex flex-col items-center gap-3 px-5 py-5 text-center">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-2xl font-semibold ${focusRing}`}>
            {organisation.name}
          </h2>
          {organisation.category ? (
            <span className="bg-amber-700 px-2 py-1 text-xs font-medium text-white">{organisation.category}</span>
          ) : null}
          {organisation.description ? <p className="text-sm">{organisation.description}</p> : null}
          {organisation.years.length > 0 ? (
            <ChipList items={organisation.years} className="bg-moss-800 text-white dark:bg-moss-300 dark:text-moss-950" />
          ) : null}
          {organisation.sourceTechnologies.length > 0 ? (
            <ChipList
              items={organisation.sourceTechnologies}
              className="border border-amber-700 text-amber-800 dark:border-amber-200 dark:text-amber-100"
            />
          ) : null}
          {organisation.topics.length > 0 ? (
            <p className="text-sm text-ink/70 dark:text-paper/70">{organisation.topics.join(", ")}</p>
          ) : null}
          <dl className="grid w-full gap-3 text-left text-sm">
            <DetailLink href={organisation.websiteUrl} label="Organisation URL" />
            <DetailLink href={organisation.codeRepositoryUrl} label="Github/Gitlab URL" />
            <DetailLink href={organisation.ideasUrl} label="Ideas" />
            <DetailLink href={organisation.guideUrl} label="Guide" />
            <DetailLink href={organisation.projectsUrl} label="Projects" />
          </dl>
          {organisation.category === "Custom" ? null : (
            <p className="text-sm text-ink/70 dark:text-paper/70">
              {organisation.projectCount === 1 ? "1 project" : `${organisation.projectCount} projects`}
            </p>
          )}
          <form method="dialog">
            <button
              type="submit"
              className={`inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
            >
              Close
            </button>
          </form>
        </div>
      </dialog>
    </li>
  );
}

export function GsocOrganisationList({
  organisations,
  page,
  total,
  pageSize,
  query,
  status = "",
}: {
  organisations: GsocOrganisationRow[];
  page: number;
  total: number;
  pageSize: number;
  query: string;
  status?: OrganisationStatusFilter;
}) {
  const filterClass = (selected: boolean) =>
    `inline-flex h-10 items-center px-3 text-sm font-medium ${buttonCorners} ${focusRing} ${
      selected
        ? "border border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink"
        : "border border-ink/20 dark:border-paper/25"
    }`;
  return (
    <section className="flex flex-col gap-4" aria-label="GSoC organisations">
      <div className="flex flex-wrap items-center justify-between gap-[1.3rem]">
        <h1 tabIndex={-1} className={`shrink-0 text-3xl font-semibold tracking-tight ${focusRing}`}>
          Resource Management
        </h1>
        <form method="get" action="/superadmin/resources" className="ml-auto w-56 max-w-full">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <label
            className={`flex h-10 items-center gap-2 px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-moss-700 dark:focus-within:outline-moss-300 ${controlClass}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="gsoc-organisation-search"
              name="q"
              defaultValue={query}
              type="search"
              placeholder="Search"
              aria-label="Search organisations"
              autoComplete="off"
              className="h-full min-w-0 w-full appearance-none bg-transparent outline-none"
            />
          </label>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterIcon />
        <a href={resourcesHref(1, query, status === "approved" ? "" : "approved")} className={filterClass(status === "approved")} aria-current={status === "approved" ? "true" : undefined}>
          Approved
        </a>
        <a href={resourcesHref(1, query, status === "disapproved" ? "" : "disapproved")} className={filterClass(status === "disapproved")} aria-current={status === "disapproved" ? "true" : undefined}>
          Disapproved
        </a>
        <CreateCustomOrganisation />
        <BulkDecision
          label="Approve all"
          pendingLabel="Approving…"
          message={`Approve all ${total} organisations in this list?`}
          query={query}
          status={status}
          disabled={total === 0}
          action={approveListedOrganisationsAction}
        />
        <BulkDecision
          label="Disapprove all"
          pendingLabel="Disapproving…"
          message={`Disapprove all ${total} organisations in this list?`}
          query={query}
          status={status}
          disabled={total === 0}
          quiet
          action={disapproveListedOrganisationsAction}
        />
      </div>
      {organisations.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No organisations matched your search.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {organisations.map((organisation) => (
            <OrganisationCard key={organisation.name} organisation={organisation} />
          ))}
        </ul>
      )}
      <Pager
        page={page}
        total={total}
        pageSize={pageSize}
        href={(nextPage) => resourcesHref(nextPage, query, status)}
      />
    </section>
  );
}
