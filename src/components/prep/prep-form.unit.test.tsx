/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it } from "vitest";

import { PrepForm } from "@/components/prep/prep-form";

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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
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

describe("prep organisation search", () => {
  it("filters the organisations linked to the program", async () => {
    const container = await render(
      <PrepForm
        board={{
          programId: "program-1",
          window: { rangeLabel: "1 Nov 2026 – 30 Nov 2026" },
          qualified: false,
          organisations: [
            { id: "aossie", name: "AOSSIE" },
            { id: "accord", name: "Accord Project" },
            { id: "owasp", name: "OWASP Foundation" },
          ],
          submissions: [],
        }}
        action={async () => ({})}
      />,
    );

    const input = container.querySelector("#prep-organisation");
    if (!(input instanceof HTMLInputElement)) {
      throw new Error("Organisation search is missing");
    }

    await act(async () => {
      input.focus();
      input.dispatchEvent(new FocusEvent("focus", { bubbles: true }));
    });
    expect(container.textContent).toContain("AOSSIE");
    expect(container.textContent).toContain("Accord Project");

    await act(async () => {
      setInputValue(input, "acc");
    });
    expect(container.textContent).toContain("Accord Project");
    expect(container.textContent).not.toContain("AOSSIE");
    expect(container.textContent).not.toContain("OWASP Foundation");

    const accord = [...container.querySelectorAll("button")].find((button) => button.textContent === "Accord Project");
    await act(async () => {
      accord?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });

    const chosen = container.querySelector("input[name='organisationId']");
    expect(chosen).toBeInstanceOf(HTMLInputElement);
    expect((chosen as HTMLInputElement).value).toBe("accord");
    expect(input.value).toBe("Accord Project");
  });
});
