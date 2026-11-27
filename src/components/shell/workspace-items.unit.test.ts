import { describe, expect, it } from "vitest";

import { navForSignedInUser, navTitle, showsWorkspaceSidebar, signedInNavItems, type NavItem } from "@/components/shell/workspace-items";

function labels(items: NavItem[]): string[] {
  return items.flatMap((item) => ("children" in item ? [item.label, ...item.children.map((child) => child.label)] : [item.label]));
}

describe("signed-in navigation", () => {
  it("opens the super admin sidebar on Overview and omits the public sections", () => {
    const items = signedInNavItems("SUPERADMIN");
    expect(items[0]).toEqual({ href: "/superadmin", label: "Overview", section: false, screen: "overview" });
    expect(items[1]).toEqual({
      href: "/superadmin/resources",
      label: "Resource Management",
      section: true,
      screen: "resources",
    });
    expect(labels(items)).toEqual([
      "Overview",
      "Resource Management",
      "Product Management",
      "Program Management",
      "PR Management",
      "Services",
      "General Management",
      "NIAT Campus Management",
      "Mentor Management",
      "Student Management",
      "Application Access",
      "Application Managed Roles",
      "Application Managed Users",
      "Application Logs",
      "Profile",
    ]);
  });

  it("opens each role on its workspace and omits the public sections", () => {
    const student = signedInNavItems("STUDENT");
    expect(student[0]).toEqual({ href: "/student/overview", label: "Overview" });
    expect(labels(student)).toEqual(["Overview", "My Github Activity", "Profile"]);
    expect(labels(signedInNavItems("MENTOR"))).toEqual(["Overview", "My Programs", "Profile"]);
    expect(labels(signedInNavItems("MENTOR"))).not.toContain("Collaborate");
    expect(labels(signedInNavItems("ADMIN")).slice(0, 3)).toEqual(["Overview", "Students", "Mentors"]);
  });

  it("shows the clicked navbar label, including pages under that item", () => {
    const items = signedInNavItems("SUPERADMIN");
    expect(navTitle(items, "/superadmin")).toBe("Overview");
    expect(navTitle(items, "/superadmin/resources")).toBe("Resource Management");
    expect(navTitle(items, "/superadmin/programs")).toBe("Program Management");
    expect(navTitle(items, "/superadmin/programs/program-1/enrollment")).toBe("Program Management");
    expect(navTitle(items, "/superadmin/pull-requests/program-1/students")).toBe("PR Management");
    expect(navTitle(items, "/superadmin/services/pr-analysis")).toBe("Services");
    expect(navTitle(items, "/superadmin/profile")).toBe("Profile");
    expect(navTitle(signedInNavItems("STUDENT"), "/student/activity")).toBe("My Github Activity");
    expect(navTitle(signedInNavItems("MENTOR"), "/mentor/programs/program-1/pods")).toBe("My Programs");
  });

  it("keeps each workspace sidebar on that role's routes", () => {
    expect(showsWorkspaceSidebar("SUPERADMIN", "/superadmin")).toBe(true);
    expect(showsWorkspaceSidebar("SUPERADMIN", "/superadmin/campus")).toBe(true);
    expect(showsWorkspaceSidebar("SUPERADMIN", "/")).toBe(false);
    expect(showsWorkspaceSidebar("SUPERADMIN", "/login")).toBe(false);
    expect(showsWorkspaceSidebar("SUPERADMIN", "/superadmin-public")).toBe(false);
    expect(showsWorkspaceSidebar("STUDENT", "/student/overview")).toBe(true);
    expect(showsWorkspaceSidebar("STUDENT", "/")).toBe(false);
    expect(showsWorkspaceSidebar("MENTOR", "/mentor")).toBe(true);
    expect(showsWorkspaceSidebar("ADMIN", "/admin/students")).toBe(true);
    expect(showsWorkspaceSidebar("ADMIN", "/superadmin")).toBe(false);
    expect(showsWorkspaceSidebar("ADMIN", "/superadmin/campus", ["campus"])).toBe(true);
    expect(showsWorkspaceSidebar("ADMIN", "/", ["campus"])).toBe(false);
    expect(labels(navForSignedInUser("ADMIN", ["universities", "students"]))).toEqual([
      "General Management",
      "NIAT Campus Management",
      "Student Management",
    ]);
  });
});
