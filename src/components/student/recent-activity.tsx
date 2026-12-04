"use client";

import { useState } from "react";

import { buttonCorners, focusRing } from "@/components/ui/styles";
import { activityPage, ACTIVITY_PAGE_SIZE } from "@/lib/student/activity-page";
import { formatTimestamp } from "@/lib/student/labels";

function repoWebUrl(name: string): string | null {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(name)) {
    return null;
  }
  return `https://github.com/${name}`;
}

export function RecentActivity({
  events,
}: {
  events: { id: string; summary: string; repoName: string; createdAt: string }[];
}) {
  const [page, setPage] = useState(1);
  const view = activityPage(events, page, ACTIVITY_PAGE_SIZE);

  return (
    <div>
      <ul className="flex flex-col">
        {view.items.map((event) => {
          const href = repoWebUrl(event.repoName);
          return (
            <li
              key={event.id}
              className="flex items-start justify-between gap-3 border-t border-ink/10 py-3 first:border-t-0 first:pt-0 dark:border-paper/10"
            >
              <div className="min-w-0">
                <p className="font-medium">{event.summary}</p>
                <p className="text-sm text-ink/70 dark:text-paper/70">{event.repoName}</p>
                <p className="text-sm text-ink/70 dark:text-paper/70">
                  <time dateTime={event.createdAt}>{formatTimestamp(event.createdAt)}</time>
                </p>
              </div>
              {href ? (
                <a
                  href={href}
                  className={`rounded-sm text-sm text-moss-700 underline underline-offset-4 dark:text-moss-300 ${focusRing}`}
                  aria-label={`Open ${event.repoName} on GitHub`}
                >
                  Open
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
      {view.pages > 1 ? (
        <nav aria-label="Recent activity pages" className="mt-3 flex items-center justify-between gap-3 border-t border-ink/10 pt-3 text-sm dark:border-paper/10">
          <button
            type="button"
            disabled={view.page === 1}
            onClick={() => setPage(view.page - 1)}
            className={`inline-flex h-9 items-center border border-ink/20 px-3 disabled:text-ink/70 dark:border-paper/25 dark:disabled:text-paper/70 ${buttonCorners} ${focusRing}`}
          >
            Previous
          </button>
          <p>
            Page {view.page} of {view.pages}
          </p>
          <button
            type="button"
            disabled={view.page === view.pages}
            onClick={() => setPage(view.page + 1)}
            className={`inline-flex h-9 items-center border border-ink/20 px-3 disabled:text-ink/70 dark:border-paper/25 dark:disabled:text-paper/70 ${buttonCorners} ${focusRing}`}
          >
            Next
          </button>
        </nav>
      ) : null}
    </div>
  );
}
