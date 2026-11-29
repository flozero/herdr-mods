import { spaces, exec, run, openOverlay } from "herdr";

const FIND = `repo="$1"; shift
for rel in "$@"; do
  if [ -f "$repo/$rel" ]; then printf '%s\\t%s\\n' "$rel" "$repo/$rel"; continue; fi
  hit=$(git -C "$repo" ls-files -- "*/$rel" 2>/dev/null | head -n 1)
  [ -n "$hit" ] && printf '%s\\t%s\\n' "$rel" "$repo/$hit"
done
exit 0`;

const slug = (s) => s.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
const PLAIN = /^[\w.@+/-]+$/;

export async function parentRepo(folder) {
  if (!folder) return null;
  const r = await exec("git", ["-C", folder, "rev-parse", "--path-format=absolute", "--git-common-dir"]).catch(() => null);
  if (!r || r.code !== 0) return null;
  const main = r.stdout.trim().replace(/\/\.git\/?$/, "");
  return { folder: main, name: main.split("/").pop() };
}

export async function filesIn(repo, rels) {
  const list = [...new Set(rels.filter((x) => x && PLAIN.test(x) && !x.split("/").includes("..")))].slice(0, 30);
  if (!repo || !list.length) return {};
  const r = await exec("sh", ["-c", FIND, "sh", repo, ...list]).catch(() => null);
  const out = {};
  for (const line of String(r?.stdout ?? "").split("\n")) {
    const [rel, path] = line.split("\t");
    if (rel && path) out[rel] = path;
  }
  return out;
}

export async function guessRepo(folders, rels, project) {
  const repos = [];
  for (const f of folders) {
    const p = await parentRepo(f);
    if (p && !repos.some((x) => x.folder === p.folder)) repos.push(p);
  }
  if (!repos.length) return null;
  let best = null;
  for (const repo of repos) {
    const found = await filesIn(repo.folder, rels);
    const hits = Object.keys(found).length;
    if (hits && (!best || hits > best.hits)) best = { ...repo, found, hits };
  }
  if (best) return best;
  const named = project && repos.find((r) => r.name.toLowerCase() === String(project).toLowerCase());
  return { ...(named ?? repos[0]), found: {}, hits: 0 };
}

export function localFolders(extra = []) {
  return [...extra, ...spaces().filter((s) => !s.machine).map((s) => s.folder)].filter(Boolean);
}

export function choices(shortId, repo, branch) {
  const out = [];
  const id = shortId.toUpperCase();
  for (const s of spaces()) {
    for (const tab of s.tabs) if (tab.name.toUpperCase().includes(id)) out.push({ kind: "go", space: s, tab, folder: s.folder });
  }
  if (repo) out.push({ kind: "worktree", folder: repo.folder, name: repo.name, branch });
  for (const s of spaces()) out.push({ kind: "tab", space: s, folder: s.folder });
  return out;
}

export async function start(c, { name, argv, task, worktreeMod }) {
  if (c.kind === "go") {
    run("space.select", { id: c.space.id });
    run("tab.select", { id: c.tab.id });
    return;
  }
  if (c.kind === "tab") {
    run("tab.new", { space: c.space.id, folder: c.folder || undefined, name, argv, task });
    run("space.select", { id: c.space.id });
    return;
  }
  if (worktreeMod) {
    openOverlay({ mod: worktreeMod, kind: "dialog", width: 800, height: 560,
      props: { folder: c.folder, branch: c.branch, name, tab: name, argv, task, repoSpace: true, ask: true } });
    return;
  }
  const home = (await exec("sh", ["-c", 'printf %s "$HOME"'])).stdout.trim();
  const path = `${home}/.herdr/worktrees/${c.folder.split("/").pop()}/${slug(c.branch)}`;
  if ((await exec("test", ["-e", path])).code !== 0) {
    const has = (await exec("git", ["-C", c.folder, "show-ref", "--verify", "--quiet", `refs/heads/${c.branch}`])).code === 0;
    const r = await exec("git", ["-C", c.folder, "worktree", "add", ...(has ? [path, c.branch] : ["-b", c.branch, path, "HEAD"])]);
    if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim().split("\n").pop());
  }
  run("space.new", { folder: path, name, tab: name, argv, task });
}
