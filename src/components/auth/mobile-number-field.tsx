import { controlClass } from "@/components/ui/styles";

export function MobileNumberField({ label, errors }: { label: string; errors?: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="mobileNumber" className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 items-center border border-ink/15 px-3 text-sm dark:border-paper/20" aria-hidden="true">
          +91
        </span>
        <input
          id="mobileNumber"
          name="mobileNumber"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          required
          aria-invalid={errors ? true : undefined}
          aria-describedby={errors ? "mobileNumber-error" : undefined}
          className={`min-w-0 flex-1 ${controlClass}`}
        />
      </div>
      {errors ? (
        <p id="mobileNumber-error" role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
