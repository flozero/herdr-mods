import { issueOf } from "./sentry.js";
import { detailOf } from "./detail.js";

let runner = async () => { throw new Error("no runner"); };
export function setRunner(fn) { runner = fn; }

const where = (org) => ({ organizationSlug: org.slug, ...(org.regionUrl ? { regionUrl: org.regionUrl } : {}) });
const idArgs = (t) => (t.issueUrl ? { issueUrl: t.issueUrl } : { issueId: t.issueId });

async function one(tool, args) {
  const [r] = await runner([{ tool, args }]);
  if (!r?.ok) throw new Error(r?.error ?? `${tool} failed`);
  return r.value;
}

export function errorKind(message) {
  const m = String(message ?? "");
  if (/not connected|refused the session|session expired|run sentry-me login|HTTP 401/i.test(m)) return "auth";
  if (/HTTP 403|permission|forbidden/i.test(m)) return "forbidden";
  if (/HTTP 404|not found/i.test(m)) return "missing";
  if (/HTTP 429|rate limit/i.test(m)) return "rate";
  if (/timed? ?out|ETIMEDOUT|ECONNRESET|fetch failed|ENOTFOUND/i.test(m)) return "network";
  return null;
}

export async function start(slug) {
  const [orgs, me] = await runner([{ tool: "find_organizations", args: {} }, { tool: "whoami", args: {} }]);
  if (!orgs?.ok) throw new Error(orgs?.error ?? "find_organizations failed");
  const list = orgs.value?.organizations ?? [];
  const org = list.find((o) => o.slug === slug) ?? list[0] ?? null;
  return { org: org && { slug: org.slug, webUrl: org.webUrl ?? `https://${org.slug}.sentry.io`, regionUrl: org.regionUrl ?? null }, me: me?.ok ? me.value?.user ?? null : null };
}

async function pages(tool, org, key, max = 20) {
  const out = [];
  let cursor = null;
  for (let n = 0; n < max; n++) {
    const v = await one(tool, { ...where(org), ...(cursor ? { cursor } : {}) });
    out.push(...(v?.[key] ?? []));
    if (!v?.hasMore || !v?.nextCursor) break;
    cursor = v.nextCursor;
  }
  return out;
}

export async function teams(org) {
  return (await pages("find_teams", org, "teams", 5)).map((t) => ({ id: String(t.id), slug: t.slug })).filter((t) => t.slug);
}

export async function projects(org) {
  return (await pages("find_projects", org, "projects")).map((p) => p.slug).filter(Boolean);
}

export async function search(org, { query, sort, period, limit = 50 }) {
  const v = await one("search_issues", { ...where(org), query, sort, period, limit });
  return (v?.issues ?? []).map(issueOf).filter(Boolean);
}

export async function detail(org, t) {
  const base = { ...where(org), ...idArgs(t) };
  const [details, activity, breadcrumbs, environment, release] = await runner([
    { tool: "get_issue_details", args: base },
    { tool: "get_issue_activity", args: { ...base, limit: 50 } },
    { tool: "get_issue_breadcrumbs", args: base },
    { tool: "get_issue_tag_values", args: { ...base, tagKey: "environment" } },
    { tool: "get_issue_tag_values", args: { ...base, tagKey: "release" } },
  ]);
  if (!details?.ok) throw new Error(details?.error ?? "get_issue_details failed");
  const v = (r) => (r?.ok ? r.value : null);
  return detailOf(details.value, { activity: v(activity), breadcrumbs: v(breadcrumbs), environment: v(environment), release: v(release) });
}

export async function issues(org, ids) {
  if (!ids.length) return [];
  const got = await runner(ids.map((issueId) => ({ tool: "get_issue_details", args: { ...where(org), issueId } })));
  return got.map((r) => (r?.ok ? issueOf(r.value?.issue) : null)).filter(Boolean);
}

export const writeArgs = (org, shortId, args) => ({ ...where(org), issueId: shortId, ...args });
