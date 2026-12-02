"use client";

import { useRef, useState } from "react";

import { controlClass } from "@/components/ui/styles";

const LENGTH = 6;

export function OtpBoxes({
  errors,
  onChange,
}: {
  errors?: string[];
  onChange?: (value: string) => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: LENGTH }, () => ""));
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const messages = errors ?? [];
  const errorId = "otp-error";

  function focusAt(index: number) {
    boxes.current[index]?.focus();
    boxes.current[index]?.select();
  }

  function commit(next: string[], focus?: number) {
    setDigits(next);
    onChange?.(next.join(""));
    if (focus !== undefined) {
      focusAt(focus);
    }
  }

  function onChangeDigit(index: number, raw: string) {
    const chars = raw.replace(/\D/g, "");
    if (!chars) {
      const next = [...digits];
      next[index] = "";
      commit(next);
      return;
    }
    const next = [...digits];
    for (let offset = 0; offset < chars.length && index + offset < LENGTH; offset += 1) {
      next[index + offset] = chars[offset] ?? "";
    }
    commit(next, index + chars.length >= LENGTH ? LENGTH - 1 : index + chars.length);
  }

  function onKeyDown(index: number, key: string) {
    if (key === "Backspace" && digits[index] === "" && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      commit(next, index - 1);
    }
    if (key === "ArrowLeft" && index > 0) {
      focusAt(index - 1);
    }
    if (key === "ArrowRight" && index < LENGTH - 1) {
      focusAt(index + 1);
    }
  }

  function onPaste(text: string) {
    const chars = text.replace(/\D/g, "").slice(0, LENGTH);
    if (!chars) {
      return;
    }
    const next = Array.from({ length: LENGTH }, (_, index) => chars[index] ?? "");
    commit(next, Math.min(chars.length, LENGTH) - 1);
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="otp-0" className="text-sm font-medium">
        Email code
      </label>
      <div className="flex gap-2" role="group" aria-describedby={messages.length > 0 ? errorId : undefined}>
        {digits.map((digit, index) => (
          <input
            key={index}
            id={index === 0 ? "otp-0" : undefined}
            ref={(node) => {
              boxes.current[index] = node;
            }}
            value={digit}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${index + 1} of ${LENGTH}`}
            aria-invalid={messages.length > 0 ? true : undefined}
            maxLength={index === 0 ? LENGTH : 1}
            required
            onChange={(event) => onChangeDigit(index, event.target.value)}
            onKeyDown={(event) => onKeyDown(index, event.key)}
            onPaste={(event) => {
              event.preventDefault();
              onPaste(event.clipboardData.getData("text"));
            }}
            className={`${controlClass} h-12 w-11 px-0 text-center text-lg`}
          />
        ))}
      </div>
      <input type="hidden" name="otp" value={digits.join("")} />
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
