"use client";

import { useState, type ReactNode } from "react";

import { Field } from "@/components/auth/field";
import { missingPasswordRules, passwordMatchStatus } from "@/lib/auth/password-match";
import { controlClass, focusRing } from "@/components/ui/styles";

export function usePasswordFields(errors?: { password?: string[]; confirmPassword?: string[] }): {
  passwordsMatch: boolean;
  passwordReady: boolean;
  revealPasswordRules: () => void;
  fields: ReactNode;
} {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const missing = missingPasswordRules(password);
  const passwordReady = missing.length === 0;
  const passwordsMatch = passwordReady && passwordMatchStatus(password, confirmPassword) === "match";
  const ruleMessages = rulesVisible ? missing : [];

  const fields = (
    <>
      <PasswordField
        id="password"
        name="password"
        label="Password"
        value={password}
        onChange={setPassword}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Element && next.closest("button")?.getAttribute("aria-label")?.toLowerCase().includes("password")) {
            return;
          }
          setRulesVisible(true);
        }}
        visible={showPassword}
        onToggle={() => setShowPassword((current) => !current)}
        requirements={ruleMessages}
        errors={ruleMessages.length > 0 ? undefined : errors?.password}
      />
      <Field
        id="confirmPassword"
        name="confirmPassword"
        label="Confirm Password"
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        onFocus={() => setRulesVisible(true)}
        errors={errors?.confirmPassword}
      />
      {passwordsMatch ? <p className="text-sm text-moss-700 dark:text-moss-300">Passwords match.</p> : null}
    </>
  );

  return { passwordsMatch, passwordReady, revealPasswordRules: () => setRulesVisible(true), fields };
}

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  visible,
  onToggle,
  requirements = [],
  errors,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: (event: { relatedTarget: EventTarget | null }) => void;
  visible: boolean;
  onToggle: () => void;
  requirements?: string[];
  errors?: string[];
}) {
  const messages = errors ?? [];
  const errorId = `${id}-error`;
  const requirementId = `${id}-requirements`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur ? (event) => onBlur(event) : undefined}
          aria-invalid={messages.length > 0 || requirements.length > 0 ? true : undefined}
          aria-describedby={
            [requirements.length > 0 ? requirementId : null, messages.length > 0 ? errorId : null].filter(Boolean).join(" ") || undefined
          }
          className={`${controlClass} w-full pr-12`}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className={`absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 items-center justify-center ${focusRing}`}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {requirements.length > 0 ? (
        <div id={requirementId} role="alert" className="text-sm text-amber-800 dark:text-amber-100">
          <p>The password must:</p>
          <ul className="mt-1 list-disc pl-5">
            {requirements.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {messages.length > 0 ? (
        <ul id={errorId} className="text-sm text-amber-800 dark:text-amber-100">
          {messages.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-4.1 4.6" />
      <path d="M6.1 6.1C3.7 7.8 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
