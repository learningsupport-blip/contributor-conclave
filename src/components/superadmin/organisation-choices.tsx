"use client";

import { focusRing } from "@/components/ui/styles";

export function OrganisationChoices({
  organisations,
  selected,
  errors,
}: {
  organisations: { id: string; name: string }[];
  selected?: ReadonlySet<string>;
  errors?: string[];
}) {
  const messages = errors ?? [];
  return (
    <fieldset aria-describedby={messages.length > 0 ? "program-organisations-error" : undefined}>
      <legend className="text-sm font-medium">Linked organisations</legend>
      {organisations.length === 0 ? (
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">Approve an organisation in Resource Management before linking it.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {organisations.map((organisation) => (
            <label key={organisation.id} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="organisationIds"
                value={organisation.id}
                defaultChecked={selected?.has(organisation.id) ?? false}
                className={`size-4 ${focusRing}`}
              />
              {organisation.name}
            </label>
          ))}
        </div>
      )}
      {messages.length > 0 ? (
        <p id="program-organisations-error" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {messages[0]}
        </p>
      ) : null}
    </fieldset>
  );
}
