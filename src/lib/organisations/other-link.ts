const OTHER_LINK_LIMIT = 20;
const pullPageSections = new Set(["files", "commits", "checks", "changes", "diffs"]);

export type OtherPullRequest = {
  url: string;
  repository: string;
  number: number;
};

/** https repository address, such as https://git.owaspblt.org/BLT. GitHub stays on the GitHub link. */
export function normalizeOtherLink(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    return null;
  }
  const host = publicHost(url.hostname);
  const parts = url.pathname.split("/").filter(Boolean);
  if (!host || parts.length === 0 || parts.some((part) => !pathSegment(part))) {
    return null;
  }
  const normalized = `https://${host}/${parts.join("/")}`;
  return normalized.length <= 300 ? normalized : null;
}

/** A pull request whose address is under a saved other link. */
export function parseOtherPullRequest(value: string): OtherPullRequest | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    return null;
  }
  const host = publicHost(url.hostname);
  const parts = url.pathname.split("/").filter(Boolean);
  if (!host || parts.length < 3) {
    return null;
  }

  let markerIndex = -1;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index]?.toLowerCase() ?? "";
    const number = parts[index + 1] ?? "";
    const gitlab = part === "merge_requests" && parts[index - 1] === "-";
    if ((part === "pull" || part === "pulls" || gitlab) && /^[1-9]\d*$/.test(number)) {
      markerIndex = index;
    }
  }
  if (markerIndex < 1) {
    return null;
  }
  const extra = parts[markerIndex + 2];
  if (parts.length > markerIndex + (extra ? 3 : 2) || (extra && !pullPageSections.has(extra.toLowerCase()))) {
    return null;
  }

  const number = Number(parts[markerIndex + 1]);
  if (!Number.isSafeInteger(number)) {
    return null;
  }
  let directory = parts.slice(0, markerIndex);
  const marker = parts[markerIndex]?.toLowerCase() ?? "";
  if (marker === "merge_requests") {
    directory = directory.slice(0, -1);
  }
  if (directory.length === 0 || directory.some((part) => !pathSegment(part))) {
    return null;
  }

  const pullPath = marker === "merge_requests" ? `${directory.join("/")}/-/merge_requests/${number}` : `${directory.join("/")}/${marker}/${number}`;
  return {
    url: `https://${host}/${pullPath}`,
    repository: `${host}/${directory.join("/")}`,
    number,
  };
}

export function repositoryMatchesOtherLink(repository: string, link: string): boolean {
  const normalized = normalizeOtherLink(link);
  if (!normalized) {
    return false;
  }
  const key = repositoryKey(normalized);
  const repo = repository.trim().toLowerCase();
  return repo === key || repo.startsWith(`${key}/`);
}

export function otherLinksFromInput(links: readonly string[]): { ok: true; urls: string[] } | { ok: false; messages: string[] } {
  const urls: string[] = [];
  const seen = new Set<string>();
  const messages: string[] = [];
  for (const link of links) {
    if (!link.trim()) {
      continue;
    }
    const normalized = normalizeOtherLink(link);
    if (!normalized) {
      messages.push("Enter an https repository link, such as https://git.example.org/BLT.");
      continue;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    urls.push(normalized);
  }
  if (messages.length > 0) {
    return { ok: false, messages };
  }
  if (urls.length > OTHER_LINK_LIMIT) {
    return { ok: false, messages: [`An organisation can list up to ${OTHER_LINK_LIMIT} other links.`] };
  }
  return { ok: true, urls };
}

function repositoryKey(normalizedLink: string): string {
  const url = new URL(normalizedLink);
  return `${url.hostname}${url.pathname}`.toLowerCase();
}

function publicHost(hostname: string): string | null {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (
    host === "github.com" ||
    host === "www.github.com" ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.includes(":") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
    !host.includes(".")
  ) {
    return null;
  }
  return host;
}

function pathSegment(value: string): boolean {
  return value !== "." && value !== ".." && value.length <= 200 && !value.includes("\\");
}
