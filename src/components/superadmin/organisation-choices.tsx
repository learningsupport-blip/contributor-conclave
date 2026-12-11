"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";

import { setLinkedOrganisationLimitAction } from "@/app/actions/programs";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { searchableOrganisationOptions } from "@/lib/student/program-enrollment-shared";
import {
  DEFAULT_LINKED_ORGANISATION_LIMIT,
  LINKED_ORGANISATION_LIMIT_MAX,
  parseLinkedOrganisationLimit,
} from "@/lib/superadmin/program-validation";

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 dark:border-paper/15 dark:bg-ink dark:text-paper";

function selectionLabel(count: number) {
  return count === 1 ? "1 organisation" : `${count} organisations`;
}

export function OrganisationChoices({
  organisations,
  selected,
  errors,
  formId,
  programId,
  limit = DEFAULT_LINKED_ORGANISATION_LIMIT,
  onLimitChange,
}: {
  organisations: { id: string; name: string }[];
  selected?: ReadonlySet<string>;
  errors?: string[];
  formId?: string;
  programId?: string;
  limit?: number;
  onLimitChange?: (limit: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const settingsRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const settingsTitleId = useId();
  const limitId = useId();
  const searchId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingLimit, setEditingLimit] = useState(false);
  const [shownLimit, setShownLimit] = useState(limit);
  const [limitDraft, setLimitDraft] = useState(String(limit));
  const [limitError, setLimitError] = useState<string | null>(null);
  const [settingsState, settingsAction, settingsPending] = useActionState(saveLimit, undefined as OrganisationFormState | undefined);
  const incoming = [...(selected ?? [])].sort().join("\n");
  const [applied, setApplied] = useState(incoming);
  const [saved, setSaved] = useState(() => new Set(selected ?? []));
  const [draft, setDraft] = useState(() => new Set(selected ?? []));
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const messages = errors ?? [];

  if (incoming !== applied) {
    setApplied(incoming);
    const next = new Set(selected ?? []);
    setSaved(next);
    setDraft(next);
  }

  useEffect(() => {
    if (!settingsOpen) {
      return;
    }
    const node = settingsRef.current;
    if (node && !node.open) {
      node.showModal();
    }
  }, [settingsOpen]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const node = dialogRef.current;
    if (node && !node.open) {
      node.showModal();
    }
    searchRef.current?.focus();
  }, [open]);

  const matches = searchableOrganisationOptions(organisations, query, "").sort((left, right) => {
    const leftSelected = draft.has(left.id) ? 0 : 1;
    const rightSelected = draft.has(right.id) ? 0 : 1;
    if (leftSelected !== rightSelected) {
      return leftSelected - rightSelected;
    }
    return left.name.localeCompare(right.name);
  });

  function toggle(id: string) {
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function selectAll() {
    setDraft(new Set(organisations.map((organisation) => organisation.id)));
  }

  function deselectAll() {
    setDraft(new Set());
  }

  async function saveLimit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await setLinkedOrganisationLimitAction(previous, formData);
    if (result.saved) {
      const savedLimit = parseLinkedOrganisationLimit(formData.get("limit"));
      if (savedLimit !== null) {
        setShownLimit(savedLimit);
      }
      setEditingLimit(false);
    }
    return result;
  }

  function openSettings() {
    setShownLimit(limit);
    setLimitDraft(String(limit));
    setLimitError(null);
    setEditingLimit(false);
    setSettingsOpen(true);
  }

  function startEditingLimit() {
    setLimitDraft(String(shownLimit));
    setLimitError(null);
    setEditingLimit(true);
  }

  function applyDraftLimit(event: { preventDefault: () => void }) {
    event.preventDefault();
    const parsed = parseLinkedOrganisationLimit(limitDraft);
    if (parsed === null) {
      setLimitError(`Enter a whole number from 1 to ${LINKED_ORGANISATION_LIMIT_MAX}.`);
      return;
    }
    onLimitChange?.(parsed);
    setShownLimit(parsed);
    setEditingLimit(false);
  }

  function openDialog() {
    setDraft(new Set(saved));
    setQuery("");
    setOpen(true);
  }

  function dismiss(event: { preventDefault: () => void; stopPropagation: () => void }) {
    event.preventDefault();
    event.stopPropagation();
    window.setTimeout(() => setOpen(false), 0);
  }

  function save(event: { preventDefault: () => void; stopPropagation: () => void }) {
    event.preventDefault();
    event.stopPropagation();
    const next = new Set(draft);
    flushSync(() => {
      setSaved(next);
    });
    const id = formId;
    window.setTimeout(() => {
      dialogRef.current?.close();
      setOpen(false);
      if (!id) {
        return;
      }
      const form = document.getElementById(id);
      if (form instanceof HTMLFormElement) {
        form.requestSubmit();
      }
    }, 0);
  }

  const savedLabel = selectionLabel(saved.size);
  const dialog = (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={dialogClass}
      onClose={() => setOpen(false)}
      onCancel={(event) => {
        event.preventDefault();
        setOpen(false);
      }}
    >
      <div className="flex max-h-[calc(100dvh-8rem)] flex-col gap-4">
        <h2 id={titleId} className="text-xl font-semibold">
          Linked organisations
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor={searchId} className="text-sm font-medium">
            Search
          </label>
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            value={query}
            placeholder="Search organisations"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
              }
            }}
            className={`${controlClass} h-11 w-full`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink/70 dark:text-paper/70">{selectionLabel(draft.size)} selected</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`inline-flex h-10 items-center justify-center border border-ink/20 px-3 text-sm font-medium disabled:opacity-60 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={selectAll}
              disabled={draft.size === organisations.length}
            >
              Select all organisations
            </button>
            <button
              type="button"
              className={`inline-flex h-10 items-center justify-center border border-ink/20 px-3 text-sm font-medium disabled:opacity-60 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={deselectAll}
              disabled={draft.size === 0}
            >
              Deselect all organisations
            </button>
          </div>
        </div>
        {matches.length === 0 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">No organisations match.</p>
        ) : (
          <ul className="max-h-[min(24rem,50vh)] overflow-y-auto border border-ink/10 dark:border-paper/10">
            {matches.map((organisation) => {
              const checked = draft.has(organisation.id);
              return (
                <li key={organisation.id} className="border-b border-ink/10 last:border-b-0 dark:border-paper/10">
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(organisation.id)}
                      className={`size-4 shrink-0 ${focusRing}`}
                    />
                    <span className="min-w-0">{organisation.name}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            className={`inline-flex h-11 items-center justify-center bg-ink px-5 text-sm font-medium text-paper dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`}
            onClick={save}
          >
            Save
          </button>
          <button
            type="button"
            className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
            onClick={dismiss}
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );

  return (
    <fieldset aria-describedby={messages.length > 0 ? "program-organisations-error" : undefined} className="flex min-w-0 flex-col items-start gap-2">
      {[...saved].map((id) => (
        <input key={id} type="hidden" name="organisationIds" value={id} />
      ))}
      {programId ? null : <input type="hidden" name="linkedOrganisationLimit" value={limit} />}
      <legend className="sr-only">Linked organisations</legend>
      <div className="flex items-center gap-1">
        {organisations.length === 0 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">Approve an organisation in Resource Management before linking it.</p>
        ) : (
          <button
            type="button"
            className={`inline-flex h-11 items-center justify-center border border-ink/20 px-4 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
            aria-haspopup="dialog"
            onClick={openDialog}
          >
            Linked organisations
            <span className="ml-2 text-ink/70 dark:text-paper/70">{savedLabel}</span>
          </button>
        )}
        <button
          type="button"
          aria-label="Linked organisation limit"
          className={`inline-flex size-11 items-center justify-center border border-ink/20 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
          onClick={openSettings}
        >
          <SettingsIcon />
        </button>
      </div>
      {messages.length > 0 ? (
        <p id="program-organisations-error" role="alert" className="text-sm text-red-700 dark:text-red-400">
          {messages[0]}
        </p>
      ) : null}
      {open ? createPortal(dialog, document.body) : null}
      {settingsOpen
        ? createPortal(
            <dialog
              ref={settingsRef}
              aria-labelledby={settingsTitleId}
              className={dialogClass}
              onClose={() => setSettingsOpen(false)}
              onCancel={(event) => {
                event.preventDefault();
                setSettingsOpen(false);
              }}
            >
              <h2 id={settingsTitleId} className="text-xl font-semibold">
                Linked organisation limit
              </h2>
              <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
                A program can be linked to at most this many organisations.
              </p>
              {editingLimit ? (
                programId ? (
                  <form action={settingsAction} className="mt-4 flex flex-col gap-4">
                    <input type="hidden" name="programId" value={programId} />
                    <LimitField id={limitId} value={limitDraft} onChange={setLimitDraft} />
                    {settingsState?.formError ? (
                      <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                        {settingsState.formError}
                      </p>
                    ) : null}
                    <LimitActions pending={settingsPending} onClose={() => setSettingsOpen(false)} />
                  </form>
                ) : (
                  <form onSubmit={applyDraftLimit} className="mt-4 flex flex-col gap-4">
                    <LimitField id={limitId} value={limitDraft} onChange={setLimitDraft} />
                    {limitError ? (
                      <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                        {limitError}
                      </p>
                    ) : null}
                    <LimitActions pending={false} onClose={() => setSettingsOpen(false)} />
                  </form>
                )
              ) : (
                <div className="mt-4 flex flex-col gap-4">
                  <div>
                    <p className="text-sm font-medium">Maximum organisations</p>
                    <p className="mt-2 text-3xl font-semibold tabular-nums">{shownLimit}</p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      className={`inline-flex h-11 items-center justify-center bg-ink px-5 text-sm font-medium text-paper dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`}
                      onClick={startEditingLimit}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
                      onClick={() => setSettingsOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </dialog>,
            document.body,
          )
        : null}
    </fieldset>
  );
}

function LimitField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        Maximum organisations
      </label>
      <input
        id={id}
        name="limit"
        type="number"
        min={1}
        max={LINKED_ORGANISATION_LIMIT_MAX}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${controlClass} h-11 w-full`}
      />
    </div>
  );
}

function LimitActions({ pending, onClose }: { pending: boolean; onClose: () => void }) {
  return (
    <div className="flex gap-3">
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-11 items-center justify-center bg-ink px-5 text-sm font-medium text-paper disabled:opacity-60 dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`}
      >
        {pending ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        onClick={onClose}
      >
        Close
      </button>
    </div>
  );
}

function SettingsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        strokeLinejoin="round"
        d="M10.3 3.6a1.8 1.8 0 0 1 3.4 0l.3 1.1a1.8 1.8 0 0 0 2.2 1.2l1.1-.3a1.8 1.8 0 0 1 2.4 2.4l-.3 1.1a1.8 1.8 0 0 0 1.2 2.2l1.1.3a1.8 1.8 0 0 1 0 3.4l-1.1.3a1.8 1.8 0 0 0-1.2 2.2l.3 1.1a1.8 1.8 0 0 1-2.4 2.4l-1.1-.3a1.8 1.8 0 0 0-2.2 1.2l-.3 1.1a1.8 1.8 0 0 1-3.4 0l-.3-1.1a1.8 1.8 0 0 0-2.2-1.2l-1.1.3a1.8 1.8 0 0 1-2.4-2.4l.3-1.1a1.8 1.8 0 0 0-1.2-2.2l-1.1-.3a1.8 1.8 0 0 1 0-3.4l1.1-.3a1.8 1.8 0 0 0 1.2-2.2l-.3-1.1a1.8 1.8 0 0 1 2.4-2.4l1.1.3a1.8 1.8 0 0 0 2.2-1.2l.3-1.1Z"
      />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}
