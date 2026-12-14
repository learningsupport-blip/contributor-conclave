"use client";

import { controlClass } from "@/components/ui/styles";

export function NameSearch({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <div className="flex justify-end">
      <label
        className={`flex h-11 w-72 max-w-full items-center gap-2 px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-moss-700 dark:focus-within:outline-moss-300 ${controlClass}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          className="h-full min-w-0 flex-1 appearance-none bg-transparent outline-none"
        />
      </label>
    </div>
  );
}
