/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it } from "vitest";

import { MentorPullRequestSummaryTable } from "@/components/superadmin/mentor-pull-request-summary-table";
import { StudentPullRequestSummaryTable } from "@/components/superadmin/student-pull-request-summary-table";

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

function typeSearch(container: HTMLElement, label: string, value: string) {
  const field = container.querySelector(`input[aria-label='${label}']`);
  if (!(field instanceof HTMLInputElement)) {
    throw new Error(`Missing ${label}`);
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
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

describe("pull request management search", () => {
  it("filters the student list by name", async () => {
    const container = await render(
      <StudentPullRequestSummaryTable
        programId="program-1"
        students={[
          { studentUserId: "ada", studentName: "Ada Lovelace", programName: "Fellowship", campusName: "NIAT", raised: 2, merged: 1, closed: 0 },
          { studentUserId: "grace", studentName: "Grace Hopper", programName: "Fellowship", campusName: "NIAT", raised: 1, merged: 0, closed: 0 },
        ]}
      />,
    );

    expect(container.textContent).toContain("Ada Lovelace");
    expect(container.textContent).toContain("Grace Hopper");
    await act(async () => {
      typeSearch(container, "Search students", "ada");
    });
    expect(container.textContent).toContain("Ada Lovelace");
    expect(container.textContent).not.toContain("Grace Hopper");
  });

  it("filters the mentor list by name", async () => {
    const container = await render(
      <MentorPullRequestSummaryTable
        programId="program-1"
        mentors={[
          { mentorUserId: "ada", mentorName: "Ada Lovelace", programName: "Fellowship", raised: 2, merged: 1, closed: 0 },
          { mentorUserId: "grace", mentorName: "Grace Hopper", programName: "Fellowship", raised: 1, merged: 0, closed: 0 },
        ]}
      />,
    );

    await act(async () => {
      typeSearch(container, "Search mentors", "hop");
    });
    expect(container.textContent).toContain("Grace Hopper");
    expect(container.textContent).not.toContain("Ada Lovelace");
  });
});
