"use client";

import { useState } from "react";

import { focusRing } from "@/components/ui/styles";
import { MENTOR_PROGRAM_ORGANISATION_COUNT, chooseOrganisationSlot, organisationOptionsForSlot } from "@/lib/mentor/program-enrollment-shared";

const columns = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
} as const;

export function MentorOrganisationFields({
  options,
  selectedIds,
  count = MENTOR_PROGRAM_ORGANISATION_COUNT,
}: {
  options: { id: string; name: string }[];
  selectedIds: string[];
  count?: number;
}) {
  const slots = count === 1 || count === 2 || count === 3 ? count : MENTOR_PROGRAM_ORGANISATION_COUNT;
  const [chosen, setChosen] = useState(() => Array.from({ length: slots }, (_, index) => selectedIds[index] ?? ""));

  return (
    <div className={`grid gap-3 ${columns[slots]}`}>
      {chosen.map((value, index) => (
        <label key={index} className="flex flex-col gap-1 text-sm">
          Organisation {index + 1}
          <select
            name="organisationIds"
            value={value}
            required
            onChange={(event) => setChosen(chooseOrganisationSlot(chosen, index, event.target.value, slots))}
            className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`}
          >
            <option value="">Choose an organisation</option>
            {organisationOptionsForSlot(options, chosen, index).map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
