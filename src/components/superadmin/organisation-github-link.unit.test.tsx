/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it, vi } from "vitest";

import { OrganisationGithubLink } from "@/components/superadmin/organisation-github-link";

vi.mock("@/app/actions/superadmin", () => ({
  setOrganisationGithubUrlAction: vi.fn(async () => ({ saved: true })),
}));

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
}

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

describe("organisation GitHub link", () => {
  it("opens the saved GitHub URL for an approved organisation", async () => {
    const container = await render(
      <OrganisationGithubLink
        id="9f1d7e3a-1b2c-4d5e-8f90-a1b2c3d4e5f6"
        name="The Mifos Initiative"
        repositoryUrl="https://github.com/openMF"
      />,
    );

    const opener = container.querySelector("button");
    expect(opener?.getAttribute("aria-label")).toBe("GitHub link for The Mifos Initiative");
    await act(async () => {
      opener?.click();
    });

    const dialog = container.querySelector("dialog");
    const field = dialog?.querySelector("input[name='repositoryUrl']");
    expect(dialog?.open).toBe(true);
    expect(field).toBeInstanceOf(HTMLInputElement);
    expect((field as HTMLInputElement).value).toBe("https://github.com/openMF");
    expect(dialog?.textContent).toContain("Save");
    expect(dialog?.textContent).toContain("Umbrella organisation");
    expect(dialog?.textContent).toContain("Other links");
    expect(dialog?.textContent).toContain("Add other link");

    const umbrella = dialog?.querySelector("input[name='umbrella']");
    expect(umbrella).toBeInstanceOf(HTMLInputElement);
    await act(async () => {
      if (umbrella instanceof HTMLInputElement) {
        umbrella.click();
      }
    });
    expect(dialog?.textContent).toContain("Add GitHub link");
  });
});
