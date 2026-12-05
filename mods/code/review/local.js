import { splitGitDiff, parseDiff } from "./diff.js";

const lineOf = (end) => end?.new_line ?? end?.old_line;
const sign = (r) => (r.kind === "add" ? "+" : r.kind === "del" ? "-" : " ");

export function noteLines(p) {
  if (!p) return null;
  const path = p.new_path ?? p.old_path;
  const end = p.new_line ?? p.old_line;
  const start = p.line_range ? lineOf(p.line_range.start) : end;
  return start != null && start !== end ? `${path}:${start}-${end}` : `${path}:${end}`;
}

function rowsFor(p, files) {
  const file = files.find((f) => f.new_path === p.new_path) ?? files.find((f) => f.old_path === p.old_path);
  if (!file?.rows) return [];
  const at = (end) => file.rows.findIndex((r) => r.kind !== "hunk"
    && (end.new_line != null ? r.new === end.new_line : r.kind === "del" && r.old === end.old_line));
  const last = at({ new_line: p.new_line ?? null, old_line: p.old_line ?? null });
  if (last < 0) return [];
  const first = p.line_range ? at(p.line_range.start) : last;
  if (first < 0) return [file.rows[last]];
  return file.rows.slice(Math.min(first, last), Math.max(first, last) + 1).filter((r) => r.kind !== "hunk");
}

export function reviewMessage({ branch, base }, notes, files, threads = []) {
  const head = `Review of my local changes on ${branch}${base ? ` (against ${base})` : ""}: ${notes.length} comment${notes.length > 1 ? "s" : ""}. Address each one, then tell me what you changed.`;
  const parts = notes.map((n, i) => {
    if (n.discussionId) {
      const said = (threads.find((x) => x.id === n.discussionId)?.notes ?? []).filter((x) => !x.system);
      const p = said[0]?.position;
      const where = p && (p.new_line != null || p.old_line != null) ? ` (${noteLines(p)})` : "";
      const rows = where ? rowsFor(p, files) : [];
      const code = rows.length ? `\n\`\`\`\n${rows.map((r) => `${sign(r)} ${r.text}`).join("\n")}\n\`\`\`` : "";
      const quoted = said.map((x) => `> @${x.author?.username ?? "?"}: ${x.body}`).join("\n");
      return `${i + 1}. Reply on the thread by ${n.who ?? `@${said[0]?.author?.username ?? "?"}`}${where}${code}${quoted ? `\n${quoted}` : ""}\nMy reply: ${n.note}`;
    }
    if (!n.position) return `${i + 1}. General\n${n.note}`;
    const rows = rowsFor(n.position, files);
    const removed = rows.length === 1 && rows[0].kind === "del" && !n.position.line_range;
    const code = rows.length ? `\n\`\`\`\n${rows.map((r) => `${sign(r)} ${r.text}`).join("\n")}\n\`\`\`` : "";
    return `${i + 1}. ${noteLines(n.position)}${removed ? " (removed line)" : ""}${code}\n${n.note}`;
  });
  return [head, ...parts].join("\n\n");
}

const AGENTS = { "claude-code": "Claude", claude: "Claude", pi: "Pi", codex: "Codex", gemini: "Gemini", opencode: "OpenCode" };

export function agentLabel(app) {
  const name = String(app ?? "").toLowerCase();
  return AGENTS[name] ?? (name ? name[0].toUpperCase() + name.slice(1) : "the agent");
}

export function threadsMessage({ iid, branch }, threads, files) {
  const head = `Reviewers left ${threads.length} thread${threads.length > 1 ? "s" : ""} on merge request !${iid}${branch ? ` (${branch})` : ""}. Address each one in this checkout, then tell me what you changed and what to answer.`;
  const parts = threads.map((x, i) => {
    const notes = (x.notes ?? []).filter((n) => !n.system);
    const p = notes[0]?.position;
    const said = notes.map((n) => `@${n.author?.username ?? "?"}: ${n.body}`).join("\n");
    if (!p || (p.new_line == null && p.old_line == null)) return `${i + 1}. General\n${said}`;
    const rows = rowsFor(p, files);
    const code = rows.length ? `\n\`\`\`\n${rows.map((r) => `${sign(r)} ${r.text}`).join("\n")}\n\`\`\`` : "";
    return `${i + 1}. ${noteLines(p)}${code}\n${said}`;
  });
  return [head, ...parts].join("\n\n");
}

// The patch with a/ and b/ whatever the person's git config says (diff.mnemonicPrefix gives c/, i/, w/; diff.noprefix none):
// the paths are read from these prefixes.
const PREFIX = ["--src-prefix=a/", "--dst-prefix=b/"];

const withRows = (max) => (f) => ({ ...f, too_large: f.diff.length > max, rows: f.diff.length > max ? [] : parseDiff(f.diff) });

// The untracked files and their patches against nothing. A `shared` object passed to several diffs of the same checkout reads
// them once (an untracked file is one git command, up to `maxUntracked` of them).
function untrackedOf(git, maxUntracked, shared) {
  if (shared?.untracked) return shared.untracked;
  const read = (async () => {
    const untracked = (await git(["ls-files", "--others", "--exclude-standard"])).stdout.split("\n").filter(Boolean).slice(0, maxUntracked);
    const extra = await Promise.all(untracked.map((path) => git(["diff", "--no-color", "--no-index", ...PREFIX, "--", "/dev/null", path])));
    return { untracked, patches: extra.map((x) => x.stdout) };
  })();
  if (shared) shared.untracked = read;
  return read;
}

async function diffFiles(git, against, { maxUntracked = 200, max = 400000, shared = null } = {}) {
  const [diff, { untracked, patches }] = await Promise.all([
    git(["diff", "--no-color", "--no-ext-diff", ...PREFIX, "-M", against]),
    untrackedOf(git, maxUntracked, shared),
  ]);
  if (diff.code !== 0) throw new Error(diff.stderr.trim() || "git diff failed");
  return { files: splitGitDiff([diff.stdout, ...patches].join("\n")).map(withRows(max)), untracked };
}

export async function workingDiff(exec, top, options = {}) {
  const git = (args) => exec("git", ["-C", top, ...args]);
  const head = await git(["rev-parse", "--verify", "--quiet", "HEAD"]);
  if (head.code !== 0) return null;
  const { files } = await diffFiles(git, "HEAD", options);
  return { base: "HEAD", fork: head.stdout.trim(), files };
}

const FIELD = "\x1f";

export function parseGraph(text) {
  return String(text ?? "").split("\n").filter((line) => line.length).map((line) => {
    const at = line.indexOf(FIELD);
    if (at < 0) return { graph: line.trimEnd() };
    const [sha, short, subject, refs, author, when] = line.slice(at + 1).split(FIELD);
    const names = refs ? refs.split(", ") : [];
    return { graph: line.slice(0, at).trimEnd(), sha, short, subject, author, when,
      head: names.some((ref) => ref === "HEAD" || ref.startsWith("HEAD -> ")),
      refs: names.map((ref) => ref.replace(/^HEAD -> /, "")).filter((ref) => ref !== "HEAD") };
  });
}

export async function commitGraph(exec, top, { refs = [], limit = 300 } = {}) {
  const format = ["", "%H", "%h", "%s", "%D", "%an", "%ar"].join(FIELD);
  const log = await exec("git", ["-C", top, "log", "--graph", "--topo-order", "--no-color", `--format=${format}`, "-n", String(limit), "HEAD", ...refs, "--"]);
  if (log.code !== 0) throw new Error(log.stderr.trim() || "git log failed");
  return parseGraph(log.stdout);
}

export async function commitDiff(exec, top, sha, { max = 400000 } = {}) {
  const shown = await exec("git", ["-C", top, "show", "--no-color", "--no-ext-diff", ...PREFIX, "-M", "--diff-merges=first-parent", "--format=%H%n%an%n%ar%n%B", sha]);
  if (shown.code !== 0) throw new Error(shown.stderr.trim() || "git show failed");
  const start = shown.stdout.search(/^diff --git /m);
  const head = (start < 0 ? shown.stdout : shown.stdout.slice(0, start)).replace(/\s+$/, "").split("\n");
  const [full, author, when, ...message] = head;
  return { sha: full, author, when, message: message.join("\n").trim(), files: splitGitDiff(start < 0 ? "" : shown.stdout.slice(start)).map(withRows(max)) };
}

// `fetch: false` (a file saved, an agent's edit) reads only the repository: no fetch, so it takes a few git commands, not the network.
export async function branchDiff(exec, top, { untracked: maxUntracked = 200, max = 400000, base = null, fetch = true, shared = null } = {}) {
  const git = (args) => exec("git", ["-C", top, ...args]);
  const names = async (args) => new Set((await git(["diff", "--name-only", "--no-ext-diff", "-M", ...args])).stdout.split("\n").filter(Boolean));
  const [branched, head, born] = await Promise.all([
    git(["branch", "--show-current"]),
    git(["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]),
    git(["rev-parse", "--verify", "--quiet", "HEAD"]).then((x) => x.code === 0),
  ]);
  const branch = branched.stdout.trim() || "HEAD";
  const stacked = base && `origin/${base}` !== head.stdout.trim() ? `origin/${base}` : null;
  // The branch's own fetch only moves origin/<branch> (pushed, ahead, behind): it runs beside the diff.
  const fetched = fetch && branch !== "HEAD" ? git(["fetch", "--quiet", "origin", branch]) : null;
  if (fetch && stacked) await git(["fetch", "--quiet", "origin", base]);
  const target = stacked && (await git(["rev-parse", "--verify", "--quiet", stacked])).code === 0 ? stacked : head.code === 0 ? head.stdout.trim() : "origin/main";
  // A repository with no commit yet has no HEAD: everything is a change against the empty tree.
  const tip = born ? "HEAD" : (await git(["hash-object", "-t", "tree", "/dev/null"])).stdout.trim();
  const mb = born ? await git(["merge-base", "HEAD", target]) : { code: 1 };
  const fork = mb.code === 0 ? mb.stdout.trim() : null;
  const [{ files: parsed, untracked }, changed] = await Promise.all([diffFiles(git, fork ?? tip, { maxUntracked, max, shared }), names([tip])]);
  await fetched;
  const count = async (range) => Number((await git(["rev-list", "--count", range])).stdout.trim()) || 0;
  const upstream = `origin/${branch}`;
  const pushed = branch !== "HEAD" && (await git(["rev-parse", "--verify", "--quiet", upstream])).code === 0;
  const common = pushed ? (await git(["merge-base", "HEAD", upstream])).stdout.trim() || fork : fork;
  const [onRemote, committed, ahead, behind] = await Promise.all([
    pushed && fork && common !== fork ? names([fork, common]) : new Set(),
    common ? names([common, "HEAD"]) : new Set(),
    pushed ? count(`${upstream}..HEAD`) : fork ? count(`${fork}..HEAD`) : 0,
    pushed ? count(`HEAD..${upstream}`) : 0,
  ]);
  for (const path of untracked) changed.add(path);
  const files = parsed.map((f) => ({ ...f, state: { uncommitted: changed.has(f.new_path), committed: committed.has(f.new_path), pushed: onRemote.has(f.new_path) } }));
  // The files changed in the working tree, untracked ones included (what `git status --porcelain` counts, without its second scan).
  return { branch, base: target, fork, files, status: { pushed, ahead, behind, dirty: changed.size } };
}

export function draftsQuestion({ iid }, drafts, files, threads = []) {
  const notes = drafts.map((x) => ({ id: x.id, note: x.note, position: x.position && (x.position.new_line != null || x.position.old_line != null) ? x.position : null,
    ...(x.discussion_id ? { discussionId: x.discussion_id } : {}) }));
  const body = reviewMessage({ branch: null, base: null }, notes, files, threads).split("\n\n").slice(1).join("\n\n");
  return `Here is my pending review of merge request !${iid}: ${drafts.length} comment${drafts.length > 1 ? "s" : ""}, not submitted yet. For each one, tell me if it is right, clear and worth posting, and what I missed in the merge request. Don't post anything.\n\n${body}`;
}
