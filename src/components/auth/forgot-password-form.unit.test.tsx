/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

vi.mock("@/app/actions/auth", () => ({
  sendPasswordResetOtpAction: vi.fn(async () => ({
    notice: "If an account exists with this email, a code was sent. It expires in 10 minutes.",
  })),
  resetPasswordAction: vi.fn(async () => ({})),
}));

const roots: Root[] = [];

async function render(node: ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(node);
  });
  return container;
}

afterEach(async () => {
  await act(async () => {
    for (const root of roots) {
      root.unmount();
    }
  });
  roots.length = 0;
  document.body.replaceChildren();
});

describe("forgot password form", () => {
  it("asks for the OTP and new password after a code is sent", async () => {
    const container = await render(<ForgotPasswordForm />);
    expect(container.textContent).toContain("Send OTP");
    expect(container.querySelector("input[name='password']")).toBeNull();

    const send = [...container.querySelectorAll("button")].find((button) => button.textContent === "Send OTP");
    await act(async () => {
      send?.click();
    });

    expect(container.textContent).toContain("Resend OTP");
    expect(container.querySelector("input[name='otp']")).toBeInstanceOf(HTMLInputElement);
    expect(container.querySelector("input[name='password']")).toBeInstanceOf(HTMLInputElement);
    expect(container.querySelector("input[name='confirmPassword']")).toBeInstanceOf(HTMLInputElement);
    expect(container.textContent).toContain("Reset password");
  });
});
