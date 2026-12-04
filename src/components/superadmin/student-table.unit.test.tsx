/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it, vi } from "vitest";

import { StudentTable, type StudentRow } from "@/components/superadmin/student-table";

vi.mock("@/app/actions/superadmin", () => ({
  deleteStudentAction: vi.fn(),
  setStudentAccessAction: vi.fn(),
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

const student: StudentRow = {
  id: "student-1",
  name: "Debashis Nayak",
  email: "cdnayak2000@gmail.com",
  university: "NIAT Hyderabad",
  batch: "2026",
  niatId: "NIAT-26",
  mobileNumber: "9000000000",
  githubUsername: "cdnayak",
  productName: "Fellowship",
  registeredAt: "2026-11-02T00:00:00.000Z",
  active: true,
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

afterEach(async () => {
  await act(async () => {
    for (const root of roots) {
      root.unmount();
    }
  });
  roots.length = 0;
  document.body.replaceChildren();
});

describe("student directory", () => {
  it("opens the student details from the name and filters the list from the search box", async () => {
    const container = await render(<StudentTable students={[student]} />);

    await act(async () => {
      [...container.querySelectorAll("button")].find((button) => button.textContent === "Debashis Nayak")?.click();
    });

    const details = [...container.querySelectorAll("dialog")].find((dialog) => dialog.open);
    expect(details?.textContent).toContain("cdnayak2000@gmail.com");
    expect(details?.textContent).toContain("NIAT-26");
    expect(details?.textContent).toContain("cdnayak");

    const search = container.querySelector("input");
    expect(search).toBeTruthy();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setValue?.call(search, "missing student");
      search?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("No matching students");
  });
});
