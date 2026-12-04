export const ACTIVITY_PAGE_SIZE = 5;

export function activityPage<T>(items: readonly T[], page: number, pageSize = ACTIVITY_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  const start = (current - 1) * pageSize;
  return {
    page: current,
    pages,
    total: items.length,
    items: items.slice(start, start + pageSize),
  };
}
