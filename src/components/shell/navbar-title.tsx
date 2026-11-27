"use client";

import { usePathname } from "next/navigation";

import { navTitle, type NavItem } from "@/components/shell/workspace-items";

export function NavbarTitle({ items }: { items: NavItem[] | null }) {
  const pathname = usePathname();
  const title = items ? navTitle(items, pathname) : null;

  if (!title) {
    return <span className="flex-1" />;
  }

  return (
    <p className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-ink sm:text-lg dark:text-paper">
      {title}
    </p>
  );
}
