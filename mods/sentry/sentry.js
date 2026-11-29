
export const FILTERS = ["unresolved", "review", "escalating", "archived"];
export const FILTER_LABEL = { unresolved: "Unresolved", review: "For review", escalating: "Escalating", archived: "Archived" };
export const PERIODS = ["1h", "24h", "7d", "14d", "30d", "90d"];
export const SORTS = ["date", "freq", "new", "user", "recommended"];
export const SORT_LABEL = { date: "Last seen", freq: "Events", new: "First seen", user: "Users", recommended: "Recommended" };
export const PRIORITIES = ["high", "medium", "low"];

export function queryFor(filter, who, { environment } = {}, text = "") {
  const q = [{
    unresolved: "is:unresolved",
    review: "is:unresolved is:for_review",
    escalating: "is:unresolved is:[escalating,regressed]",
    archived: "is:archived",
  }[filter] ?? "is:unresolved"];
  if (who === "me") q.push("assigned_or_suggested:me");
  else if (who === "teams") q.push("assigned_or_suggested:[me,my_teams]");
  else if (String(who).startsWith("team:")) q.push(`assigned_or_suggested:#${who.slice(5)}`);
  if (environment) q.push(`environment:${environment}`);
  return [...q, String(text).trim()].filter(Boolean).join(" ");
}

export function whoLabel(who) {
  if (who === "me") return "Me";
  if (who === "teams") return "Me and my teams";
  if (who === "all") return "Everyone";
  return String(who).startsWith("team:") ? `#${who.slice(5)}` : String(who);
}

export function target(text, webUrl) {
  const s = String(text ?? "").trim();
  if (!s) return null;
  if (/^https?:\/\/[^\s]*\/issues\/([^/?#\s]+)/.test(s)) return { issueUrl: s };
  if (/^\d{6,}$/.test(s) && webUrl) return { issueUrl: `${webUrl}/issues/${s}/` };
  if (/^[A-Za-z][A-Za-z0-9-]*-[0-9A-Za-z]{1,8}$/.test(s) && /\d/.test(s.split("-").pop())) return { issueId: s.toUpperCase() };
  return null;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function shortIdsIn(texts, slugs, max = 10) {
  const keys = [...new Set(slugs.map((x) => String(x).toUpperCase()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!keys.length) return [];
  const re = new RegExp(`(?:^|[^A-Z0-9-])(${keys.map(escape).join("|")})-([0-9A-Z]{1,8})(?![A-Z0-9])`, "g");
  const out = [];
  for (const text of texts) {
    for (const m of String(text ?? "").toUpperCase().replace(/(^|[^A-Z0-9])SENTRY-/g, "$1 ").matchAll(re)) {
      if (!/\d/.test(m[2])) continue;
      const id = `${m[1]}-${m[2]}`;
      if (!out.includes(id)) out.push(id);
      if (out.length >= max) return out;
    }
  }
  return out;
}

export const shortIdIn = (texts, slugs) => shortIdsIn(texts, slugs, 1)[0] ?? null;

const line = (s) => (s == null ? null : String(s).replace(/\s+/g, " ").trim());

export function issueOf(x) {
  if (!x?.shortId) return null;
  return {
    shortId: x.shortId,
    title: line(x.title) ?? "",
    url: x.url ?? null,
    status: x.status ?? null,
    substatus: x.substatus ?? null,
    category: x.issueCategory ?? x.issueType ?? null,
    occurrences: x.occurrences ?? 0,
    users: x.usersImpacted ?? 0,
    assignedTo: x.assignedTo ?? null,
    firstSeen: x.firstSeen ?? null,
    lastSeen: x.lastSeen ?? null,
    culprit: line(x.culprit) || null,
    project: x.projectSlug ?? x.project ?? null,
    platform: x.platform ?? null,
    priority: x.priority ?? null,
  };
}

export function statusText(i) {
  if (!i?.status) return "";
  const sub = String(i.substatus ?? "").replace(/^archived_/, "").replace(/_/g, " ");
  return sub && sub !== i.status ? `${i.status} · ${sub}` : i.status;
}

export const STATUS_CHOICES = [
  { key: "unresolved", label: "Unresolved", args: { status: "unresolved" }, fields: { status: "unresolved", substatus: "ongoing" } },
  { key: "resolved", label: "Resolved", args: { status: "resolved" }, fields: { status: "resolved", substatus: null } },
  { key: "next", label: "Resolved in the next release", args: { status: "resolvedInNextRelease" }, fields: { status: "resolved", substatus: "in next release" } },
  { key: "escalating", label: "Ignored until it escalates", args: { status: "ignored", ignoreMode: "untilEscalating" }, fields: { status: "ignored", substatus: "until escalating" } },
  { key: "1h", label: "Ignored for an hour", args: { status: "ignored", ignoreMode: "forDuration", ignoreDurationMinutes: 60 }, fields: { status: "ignored", substatus: "for an hour" } },
  { key: "24h", label: "Ignored for a day", args: { status: "ignored", ignoreMode: "forDuration", ignoreDurationMinutes: 1440 }, fields: { status: "ignored", substatus: "for a day" } },
  { key: "1w", label: "Ignored for a week", args: { status: "ignored", ignoreMode: "forDuration", ignoreDurationMinutes: 10080 }, fields: { status: "ignored", substatus: "for a week" } },
  { key: "forever", label: "Ignored forever", args: { status: "ignored", ignoreMode: "forever" }, fields: { status: "ignored", substatus: "forever" } },
];

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (!iso || !Number.isFinite(s)) return "";
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d`;
  if (s < 86400 * 365) return `${Math.floor(s / (86400 * 30))}mo`;
  return `${Math.floor(s / (86400 * 365))}y`;
}

export const count = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n ?? 0));

export function issueBranch(shortId, prefix) {
  const b = `sentry-${String(shortId).toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`;
  return prefix ? `${prefix}/${b}` : b;
}
