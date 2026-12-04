/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it, vi } from "vitest";

import { MentorDirectory } from "@/components/superadmin/mentor-directory";
import type { ManagedMentor } from "@/lib/superadmin/mentor-model";

vi.mock("@/app/actions/superadmin", () => ({
  approveMentorAction: vi.fn(),
  setMentorActiveAction: vi.fn(),
  deleteMentorAction: vi.fn(async () => ({})),
}));

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
}

HTMLDialogElement.prototype.close = function close() {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

const roots: Root[] = [];

const mentor: ManagedMentor = {
  id: "mentor-1",
  firstName: "Ada",
  lastName: "Mentor",
  email: "ada@example.com",
  employeeId: "EMP-1",
  mobileNumber: "+919000000000",
  githubUsername: "ada",
  approvalStatus: "APPROVED",
  kind: "GSOC",
  active: false,
  registeredAt: "2026-01-15T00:00:00.000Z",
  organisations: [],
  programs: [],
};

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

function buttonNamed(container: ParentNode, name: string) {
  return [...container.querySelectorAll("button")].find((button) => button.textContent === name);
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

describe("mentor deletion", () => {
  it("confirms in a card, then shows the success message in that card", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const container = await render(<MentorDirectory mentors={[mentor]} />);

    await act(async () => {
      buttonNamed(container, "View details")?.click();
    });
    const details = [...container.querySelectorAll("dialog")].find((dialog) => dialog.open);
    expect(details?.textContent).toContain("+919000000000");
    await act(async () => {
      buttonNamed(details ?? container, "Delete")?.click();
    });

    const confirmation = [...container.querySelectorAll("dialog")].find((dialog) => dialog.textContent?.includes("Are you sure"));
    expect(confirmation?.open).toBe(true);
    expect(confirmation?.textContent).toContain("Are you sure you want to delete Ada Mentor?");
    expect(confirm).not.toHaveBeenCalled();

    await act(async () => {
      buttonNamed(confirmation ?? container, "Yes")?.click();
    });

    expect(confirmation?.textContent).toContain("Mentor deleted");
    expect(confirmation?.textContent).toContain("Ada Mentor was deleted.");
    expect(buttonNamed(confirmation ?? container, "Close")).toBeTruthy();
    confirm.mockRestore();
  });
});
