export const APPLICATION_SCREENS = [
  { id: "overview", label: "Overview", href: "/superadmin", group: "top" },
  { id: "resources", label: "Resource Management", href: "/superadmin/resources", group: "top" },
  { id: "products", label: "Product Management", href: "/superadmin/products", group: "top" },
  { id: "programs", label: "Program Management", href: "/superadmin/programs", group: "top" },
  { id: "prs", label: "PR Management", href: "/superadmin/pull-requests", group: "top" },
  { id: "services", label: "Services", href: "/superadmin/services", group: "top" },
  { id: "campus", label: "NIAT Campus Management", href: "/superadmin/campus", group: "general" },
  { id: "mentors", label: "Mentor Management", href: "/superadmin/mentors", group: "general" },
  { id: "students", label: "Student Management", href: "/superadmin/students", group: "general" },
  { id: "roles", label: "Application Managed Roles", href: "/superadmin/roles", group: "access" },
  { id: "users", label: "Application Managed Users", href: "/superadmin/users", group: "access" },
  { id: "logs", label: "Application Logs", href: "/superadmin/logs", group: "access" },
  { id: "profile", label: "Profile", href: "/superadmin/profile", group: "account" },
] as const;

export type ApplicationScreenId = (typeof APPLICATION_SCREENS)[number]["id"];

const SCREEN_IDS = new Set<string>(APPLICATION_SCREENS.map((screen) => screen.id));

/** Earlier roles stored these two screens. They now grant NIAT Campus Management. */
const CAMPUS_SCREEN_IDS = new Set(["campus", "universities", "batches"]);

export function isApplicationScreen(value: string): value is ApplicationScreenId {
  return SCREEN_IDS.has(value);
}

export function grantsScreen(granted: readonly string[] | null | undefined, screen: string): boolean {
  if (!granted) {
    return false;
  }
  if (granted.includes(screen)) {
    return true;
  }
  return CAMPUS_SCREEN_IDS.has(screen) && granted.some((id) => CAMPUS_SCREEN_IDS.has(id));
}

export function expandGrantedScreens(granted: readonly string[]): Set<string> {
  const expanded = new Set(granted);
  if (granted.some((id) => CAMPUS_SCREEN_IDS.has(id))) {
    expanded.add("campus");
  }
  return expanded;
}

export function screenLabel(id: string): string {
  return APPLICATION_SCREENS.find((screen) => screen.id === id)?.label ?? id;
}

export function firstScreenHref(screens: readonly string[]): string | null {
  const granted = expandGrantedScreens(screens);
  return APPLICATION_SCREENS.find((screen) => granted.has(screen.id))?.href ?? null;
}
