import { issueOf } from "./sentry.js";

const LIBRARY = /(?:^|\/)(?:site-packages|dist-packages|node_modules|vendor|\.venv|venv)\/|^<|^\/usr\/(?:local\/)?lib\/python|\/lib\/python\d+(?:\.\d+)?\/(?!site-packages|dist-packages)|^internal\/|^node:/;
const INSTALLED = /^.*?(?:site-packages|dist-packages|node_modules)\//;
const DEPLOYED = /^\/(?:app|code|srv|opt\/[^/]+|usr\/src\/app|var\/task|workspace|home\/[^/]+\/[^/]+)\//;

export function relPath(filename) {
  const f = String(filename ?? "");
  if (!f || f.startsWith("<")) return null;
  if (INSTALLED.test(f)) return f.replace(INSTALLED, "");
  return f.replace(DEPLOYED, "").replace(/^\.?\//, "") || null;
}

export const isLibrary = (filename) => LIBRARY.test(String(filename ?? ""));

export function frameOf(f) {
  return {
    file: f.filename ?? f.absPath ?? f.module ?? "",
    rel: relPath(f.filename ?? f.absPath),
    module: f.module ?? null,
    fn: f.function ?? null,
    line: f.lineNo ?? f.lineno ?? null,
    code: typeof f.contextLine === "string" ? f.contextLine.trim() : null,
    library: isLibrary(f.filename ?? f.absPath ?? ""),
  };
}

export function exceptionsOf(event) {
  const list = Array.isArray(event?.exceptions) ? event.exceptions : [];
  return list.map((e) => ({
    type: e.type ?? "Error",
    value: e.value ?? "",
    module: e.module ?? null,
    handled: e.mechanism?.handled ?? null,
    frames: (e.stacktrace?.frames ?? []).map(frameOf).reverse(),
  })).reverse();
}

export function inRepo(frames, found) {
  return frames.map((f) => (f.rel && found[f.rel] ? { ...f, path: found[f.rel], library: false } : f));
}

export function frameGroups(frames, open = new Set()) {
  if (!frames.some((f) => !f.library)) return frames.map((f, n) => ({ kind: "app", frame: { ...f, n }, library: true }));
  const out = [];
  for (const [n, f] of frames.entries()) {
    const last = out[out.length - 1];
    if (f.library) {
      if (last?.kind === "library") last.frames.push({ ...f, n });
      else out.push({ kind: "library", at: n, frames: [{ ...f, n }] });
    } else out.push({ kind: "app", frame: { ...f, n } });
  }
  return out.flatMap((g) => (g.kind === "library" && (open.has(g.at) || g.frames.length === 1)
    ? g.frames.map((frame) => ({ kind: "app", frame, library: true }))
    : [g]));
}

const crumbText = (c) => {
  if (c.message) return String(c.message);
  if (c.data == null) return "";
  try {
    const d = typeof c.data === "string" ? JSON.parse(c.data) : c.data;
    const inner = d?.data ?? d;
    if (inner?.url) return `${inner.method ?? ""} ${inner.url} ${inner.status_code ?? ""}`.trim();
    return JSON.stringify(inner);
  } catch { return String(c.data); }
};

export function crumbsOf(v) {
  return (v?.breadcrumbs ?? []).map((c) => ({
    at: c.timestamp ?? null,
    level: c.level ?? "info",
    category: c.category ?? c.type ?? "",
    text: crumbText(c).replace(/\s+/g, " ").slice(0, 400),
  }));
}

const ACTIVITY = {
  first_seen: () => "first seen",
  set_regression: (a) => `regressed${a.version ? ` in ${a.version.slice(0, 12)}` : ""}`,
  set_resolved: () => "resolved",
  set_resolved_in_release: (a) => `resolved in release ${String(a.version ?? "").slice(0, 12)}`.trim(),
  set_resolved_by_age: () => "resolved by age",
  set_resolved_in_commit: (a) => `resolved in commit ${a.commit?.id?.slice(0, 8) ?? ""}`.trim(),
  set_resolved_in_pull_request: (a) => `resolved by ${a.pullRequest?.title ? `"${a.pullRequest.title}"` : "a merge request"}`,
  pull_request_merged: (a) => `merged ${a.pullRequest?.title ? `"${a.pullRequest.title}"` : "a merge request"}`,
  set_unresolved: () => "unresolved",
  set_ignored: () => "ignored",
  set_escalating: () => "escalating",
  auto_set_ongoing: () => "marked ongoing",
  assigned: (a) => `assigned to ${a.assignee?.name ?? a.assignee?.email ?? "someone"}`,
  unassigned: () => "unassigned",
  note: () => "commented",
  set_priority: (a) => `priority ${a.priority ?? a.text ?? ""}`.trim(),
  merge: () => "merged issues",
  create_issue: () => "linked an issue",
};

export function activityOf(v) {
  const notes = new Map((v?.comments ?? []).map((c) => [String(c.id), c]));
  return (v?.activity ?? []).map((a) => {
    const note = a.commentId ? notes.get(String(a.commentId)) : null;
    const kind = a.type ?? "";
    const text = a.text ?? note?.text ?? null;
    return {
      id: a.id ?? `${kind}-${a.dateCreated}`,
      at: a.dateCreated ?? null,
      who: a.author && a.author !== "system" ? a.author : null,
      what: (ACTIVITY[kind] ?? (() => kind.replace(/^set_/, "").replace(/_/g, " ")))(a),
      note: kind === "note" ? text : null,
    };
  });
}

export function tagsOf(event) {
  return (Array.isArray(event?.tags) ? event.tags : []).filter((t) => t?.key).map((t) => ({ key: String(t.key), value: String(t.value ?? "") }));
}

export function topValues(v) {
  const t = v?.tag;
  if (!t) return null;
  return { key: t.key, total: t.totalValues ?? 0, values: (t.topValues ?? []).map((x) => ({ value: String(x.value), count: x.count ?? 0 })) };
}

export function externalOf(v) {
  const list = Array.isArray(v?.externalIssues) ? v.externalIssues : Array.isArray(v?.externalIssues?.issues) ? v.externalIssues.issues : [];
  return list.map((x) => ({ title: x.displayName ?? x.title ?? x.key ?? x.url ?? "", url: x.url ?? x.webUrl ?? null, kind: x.serviceType ?? x.integrationName ?? x.provider ?? null }))
    .filter((x) => x.title || x.url);
}

export function suspectOf(v) {
  const s = v?.suspectCommit;
  if (!s || typeof s !== "object") return null;
  const c = s.commit ?? s;
  const id = c.id ?? c.sha ?? null;
  if (!id && !c.message) return null;
  return { id, message: String(c.message ?? "").split("\n")[0], author: c.author?.name ?? c.author?.email ?? null, repo: c.repository?.name ?? c.repository ?? null };
}

export function detailOf(details, more = {}) {
  const v = details ?? {};
  const event = v.event ?? null;
  return {
    issue: issueOf(v.issue),
    event: event ? { id: event.id ?? null, at: event.occurredAt ?? null, platform: event.platform ?? null, message: event.message ?? null } : null,
    exceptions: exceptionsOf(event),
    tags: tagsOf(event),
    related: (v.relatedIssues?.issues ?? []).map((x) => ({ shortId: x.shortId, title: x.title ?? "", status: x.status ?? null, relations: x.relations ?? [] })).filter((x) => x.shortId),
    external: externalOf(v),
    suspect: suspectOf(v),
    crumbs: crumbsOf(more.breadcrumbs),
    activity: activityOf(more.activity),
    spread: [topValues(more.environment), topValues(more.release)].filter(Boolean),
    at: Date.now(),
  };
}
