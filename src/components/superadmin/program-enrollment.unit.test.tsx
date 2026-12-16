/**
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { afterEach, describe, expect, it, vi } from "vitest";

import { setMentorOrganisationCountAction } from "@/app/actions/programs";
import { ProgramEnrollmentBoard } from "@/components/superadmin/program-enrollment";

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/app/actions/programs", () => ({
  setMentorOrganisationCountAction: vi.fn(async () => ({ saved: true })),
  setStudentOrganisationCountAction: vi.fn(),
}));

vi.mock("@/app/actions/program-membership", () => ({
  enrollMentorOnProgramAction: vi.fn(),
  enrollStudentOnProgramAction: vi.fn(),
  removeMentorFromProgramAction: vi.fn(),
  removeStudentFromProgramAction: vi.fn(),
  setEnrolledMentorOrganisationsAction: vi.fn(),
  setEnrolledMentorOrganisationsUnlockedAction: vi.fn(),
  setEnrolledStudentOrganisationsAction: vi.fn(),
  setStudentOrganisationsUnlockedAction: vi.fn(),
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

function buttonNamed(container: ParentNode, name: string) {
  return [...container.querySelectorAll("button")].find((button) => button.textContent === name);
}

function requirementSelect(container: ParentNode) {
  const select = container.querySelector("select");
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error("Organisation count select was not rendered.");
  }
  return select;
}

async function choose(select: HTMLSelectElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
    setter?.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

afterEach(async () => {
  await act(async () => {
    for (const root of roots) {
      root.unmount();
    }
  });
  roots.length = 0;
  document.body.replaceChildren();
  vi.mocked(setMentorOrganisationCountAction).mockClear();
});

describe("student enrollment export", () => {
  it("offers a download for enrolled students and students who are not enrolled", async () => {
    const container = await render(
      <ProgramEnrollmentBoard
        programId="program-1"
        group="students"
        studentCount={1}
        mentorCount={0}
        mentorOrganisationCount={0}
        studentOrganisationCount={2}
        organisations={[]}
        enrollmentClosed={null}
        students={{
          enrolled: [
            {
              userId: "student-1",
              name: "Nakul Sondh",
              email: "nakul@example.com",
              organisationsUnlocked: false,
              organisationChangeRequested: false,
              primaryId: null,
              primaryName: "AOSSIE",
              secondaryId: null,
              secondaryName: "FOSSASIA",
              organisationChanges: [],
            },
          ],
          available: [],
        }}
        mentors={{ enrolled: [], available: [] }}
      />,
    );

    const links = [...container.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toContain("/superadmin/programs/program-1/enrollment/export?scope=enrolled");
    expect(links).toContain("/superadmin/programs/program-1/enrollment/export?scope=available");
  });
});

describe("mentor program requirement", () => {
  it("turns Edit into Save so the organisation count can be changed", async () => {
    const container = await render(
      <ProgramEnrollmentBoard
        programId="program-1"
        group="mentors"
        studentCount={0}
        mentorCount={2}
        mentorOrganisationCount={3}
        studentOrganisationCount={2}
        organisations={[]}
        enrollmentClosed={null}
        students={{ enrolled: [], available: [] }}
        mentors={{ enrolled: [], available: [] }}
      />,
    );

    expect(buttonNamed(container, "Config")).toBeUndefined();
    await act(async () => {
      buttonNamed(container, "Program Requirement")?.click();
    });

    expect(requirementSelect(container).disabled).toBe(true);
    expect(requirementSelect(container).value).toBe("3");
    expect(buttonNamed(container, "Edit")).toBeDefined();
    expect(buttonNamed(container, "Save")).toBeUndefined();

    await act(async () => {
      buttonNamed(container, "Edit")?.click();
    });
    expect(requirementSelect(container).disabled).toBe(false);
    expect(buttonNamed(container, "Save")).toBeDefined();
    expect(buttonNamed(container, "Edit")).toBeUndefined();

    await choose(requirementSelect(container), "1");
    await act(async () => {
      buttonNamed(container, "Save")?.click();
    });

    expect(setMentorOrganisationCountAction).toHaveBeenCalled();
    const formData = vi.mocked(setMentorOrganisationCountAction).mock.calls[0]?.[1];
    expect(formData).toBeInstanceOf(FormData);
    expect((formData as FormData).get("count")).toBe("1");
    expect(requirementSelect(container).disabled).toBe(true);
    expect(requirementSelect(container).value).toBe("1");
    expect(buttonNamed(container, "Edit")).toBeDefined();
    expect(buttonNamed(container, "Save")).toBeUndefined();
    expect(container.textContent).toContain("Each mentor chooses 1 organisations");
  });

  it("confirms the pod names before removing a mentor from the program", async () => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.open = true;
      };
    }
    const container = await render(
      <ProgramEnrollmentBoard
        programId="program-1"
        group="mentors"
        studentCount={0}
        mentorCount={1}
        mentorOrganisationCount={2}
        studentOrganisationCount={2}
        organisations={[]}
        enrollmentClosed={null}
        students={{ enrolled: [], available: [] }}
        mentors={{
          enrolled: [
            {
              userId: "mentor-1",
              name: "Debashis Nayak",
              email: "debashis.nayak@nxtwave.co.in",
              organisationsUnlocked: false,
              organisationChangeRequested: false,
              selectedIds: [],
              organisationNames: [],
              organisationChanges: [],
              pods: [{ name: "POD 1", sprintName: "Foundation Sprint", weekNumber: 1 }],
            },
          ],
          available: [],
        }}
      />,
    );

    await act(async () => {
      buttonNamed(container, "Remove from program")?.click();
    });
    const dialog = [...container.querySelectorAll("dialog")].find((item) => item.open);
    expect(dialog?.textContent).toContain("POD 1 · Foundation Sprint · Week 1");
    expect(dialog?.textContent).toContain("previous pod mentor");
    expect(buttonNamed(dialog ?? container, "Confirm remove")).toBeTruthy();
  });
});
