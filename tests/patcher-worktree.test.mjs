import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = process.env.HERDR_APP_HOME ?? join(homedir(), ".config/herdr-app");
const patcherSource = readFileSync(join(here, "../mods/patcher/main.js"), "utf8");
const PATCHES = JSON.parse(patcherSource.match(/const PATCHES = (\[[^\]]*\]);/)[1]);
const ORIGINALS = ["mods/worktree", "mods/menu", "mods/new-menu", "mods/sheet-side", "mods/sheet-tabs", "mods/workspace-status", "layouts/main.json"];
const haveHerdr = ORIGINALS.every((p) => existsSync(join(app, p)));

function patched() {
  const root = mkdtempSync(join(tmpdir(), "patcher-test-"));
  for (const p of ORIGINALS) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    cpSync(join(app, p), join(root, p), { recursive: true });
  }
  for (const name of PATCHES) {
    const r = spawnSync("git", ["apply", join(here, "../mods/patcher/patches", `${name}.patch`)], { cwd: root, encoding: "utf8", env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(root) } });
    if (r.status !== 0) throw new Error(`${name}.patch: ${r.stderr}`);
  }
  return root;
}
const built = haveHerdr ? patched() : null;
process.on("exit", () => built && rmSync(built, { recursive: true, force: true }));
const sourceOf = (mod, file = "main.js") => readFileSync(join(built, "mods", mod, file), "utf8").replace(/^import .*;\n/gm, "").replace(/^export (default )?/gm, "");
const spaceListOf = (globals) => {
  const g = { layoutOptions: () => ({}), localStorage: { getItem: () => null, setItem() {} }, ...globals, checking: () => true };
  const SpaceList = new Function(...Object.keys(g), `${sourceOf("sheet-side", "spaces.js")}; return SpaceList;`)(...Object.values(g));
  return new SpaceList(null, false);
};

function element() {
  const node = { id: "", children: [] };
  const el = new Proxy(node, { get: (_, method) => {
    if (method === "node") return node;
    return (...args) => {
      if (method === "id") node.id = args[0];
      if (method === "tooltip") node.tooltip = args[0];
      if (method === "child" || method === "content") node.children.push(args[0]?.node ?? args[0]);
      if (method === "children") node.children.push(...args[0].map((child) => child?.node ?? child));
      if (method === "when" && args[0]) args[1](el);
      return el;
    };
  } });
  return el;
}
const textOf = (node) => (typeof node === "string" ? node : (node?.children ?? []).map(textOf).join(" "));

function inputState(value = "") {
  const handlers = {};
  return { on: (event, f) => { handlers[event] = f; }, value: () => value, set_value: (v) => { value = v; }, focus() {}, handlers };
}

const repo = { name: "repo", main: "/home/user/code/repo", top: "/home/user/code/repo", linked: false };

function harness({ settings = null, files = {}, extra = {}, reply = () => undefined, spaceList = [], paneList = [] } = {}) {
  const writes = [];
  const executions = [];
  const notices = [];
  const store = {};
  const globals = {
    View: class {}, div: element, v_flex: element, h_flex: element, svg: element, image: element,
    Input: { new: () => { const el = element(); el.node.input = true; return el; } },
    Textarea: { new: () => { const el = element(); el.node.input = true; return el; } }, TextareaState: { new: (o) => inputState(o?.value ?? "") }, Scrollbar: { vertical: element }, Popup: { new: (_id, trigger) => element().child(trigger) }, InputState: { new: (o) => inputState(o?.value ?? "") }, theme: () => ({}),
    appHome: () => "/app", home: () => "/home/user",
    readTextFile: async (path) => (path === "/app/settings.json" ? settings && JSON.stringify(settings) : files[path] ?? null),
    spaces: () => structuredClone(spaceList), panes: () => structuredClone(paneList),
    props: () => ({ overlay: "overlay", ...extra }), closeOverlay: () => {},
    run: (command, args) => writes.push([command, args]),
    exec: async (command, args, options) => {
      executions.push({ command, args, ...options });
      const listed = command === "git" && args.includes("worktree") && args.includes("list")
        ? { code: 0, stdout: `worktree ${worktree.repo.top}\nHEAD 0000000\nbranch refs/heads/feature\n` }
        : { code: 0 };
      return { stdout: "", stderr: "", ...(reply(command, args) ?? listed) };
    },
    notice: (n) => notices.push(n), notify: (n) => notices.push(n),
    shared: (k) => store[k], setShared: (k, v) => { store[k] = v; }, checking: () => false,
    window: () => ({ platform: "macos" }), keys: () => [], terminals: () => [], knownAgents: async () => [], openOverlay: () => {},
  };
  const names = ["Worktree", "worktreeSettings", "withSetup", "lockOf", "lockedBy", "branchOf", "parseSkills", "withPrefix", "insertSkill", "firstMessage", "prefilled"];
  const loaded = new Function(...Object.keys(globals), `${sourceOf("worktree")}; return { ${names.join(", ")} };`)(...Object.values(globals));
  const worktree = new loaded.Worktree();
  Object.assign(worktree, { opening: false, text: "", at: 0, repo, userHome: "/home/user", root: "/home/user/.herdr/worktrees",
    message: inputState(), spaceName: inputState(), input: inputState(), prefix: inputState("workflow-"), skills: [], dirty: false, unpushed: [], locked: null, naming: 0 });
  return { ...loaded, worktree, writes, executions, notices, store, globals };
}
const project = (worktrees) => ({ [`${repo.main}/.herdr/settings.json`]: JSON.stringify({ worktrees }) });
const skip = !haveHerdr && "Herdr's originals aren't installed here";

test("every patch applies in order on this Herdr's originals and the layout stays valid JSON", { skip }, () => {
  assert.ok(PATCHES.length >= 6);
  for (const name of PATCHES) assert.ok(existsSync(join(here, "../mods/patcher/patches", `${name}.md`)), `${name}.md documents it`);
  const layout = JSON.parse(readFileSync(join(built, "layouts/main.json"), "utf8"));
  assert.deepEqual(layout.floating.map((f) => f.content.mod), ["patcher", "worktree-sync"]);
  for (const mod of ["worktree/main.js", "menu/main.js", "new-menu/main.js", "sheet-tabs/main.js", "sheet-side/main.js", "sheet-side/spaces.js", "sheet-side/menus.js"]) {
    const file = join(built, "mods", mod);
    writeFileSync(`${file}.mjs`, readFileSync(file));
    const r = spawnSync(process.execPath, ["--check", `${file}.mjs`], { encoding: "utf8" });
    rmSync(`${file}.mjs`);
    assert.equal(r.status, 0, `${mod}: ${r.stderr}`);
  }
  assert.equal(layout.terminal_menu, "my-menu");
  const opened = readdirSync(join(built, "mods")).flatMap((m) => readdirSync(join(built, "mods", m)).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(built, "mods", m, f), "utf8")).join("\n").match(/mod: "(?:my-)?(?:worktree|new-menu)"/g) ?? []);
  assert.ok(opened.length >= 4 && opened.every((m) => m.includes("my-")), opened.join(", "));
});

test("the project's .herdr/settings.json wins over the person's worktrees.repos entry, which wins over settings.json worktrees", { skip }, async () => {
  for (const [settings, files, dir, deleteBranch] of [
    [null, {}, "/home/user/.herdr/worktrees/repo", false],
    [{ worktrees: { directory: "/srv/wt", deleteBranch: true } }, {}, "/srv/wt/repo", true],
    [{ worktrees: { repos: { "~/code/repo": { directory: ".claude/worktrees", deleteBranch: false } }, deleteBranch: true } }, {}, "/home/user/code/repo/.claude/worktrees", false],
    [{ worktrees: { repos: { "~/code/repo": { directory: ".claude/worktrees" } } } }, project({ directory: "../repo.worktrees", deleteBranch: true }), "/home/user/code/repo.worktrees", true],
  ]) {
    const { worktreeSettings } = harness({ settings, files });
    const s = await worktreeSettings(repo, "/home/user", null, true);
    assert.equal(s.dir, dir);
    assert.equal(s.deleteBranch, deleteBranch);
  }
  const { worktreeSettings } = harness({ settings: { worktrees: { setup: "mine-setup", teardown: "mine-down", branchPrefix: "me/" } }, files: project({ setup: "repo-setup", teardown: "repo-down" }) });
  const s = await worktreeSettings(repo, "/home/user", null, false);
  assert.deepEqual([s.dir, s.setup, s.teardown, s.branchPrefix], [null, ["mine-setup", "repo-setup"], ["repo-down", "mine-down"], "me/"]);
});

test("broken settings say what is wrong", { skip }, async () => {
  for (const [settings, files, message] of [
    [null, { [`${repo.main}/.herdr/settings.json`]: "{" }, ".herdr/settings.json:"],
    [null, { [`${repo.main}/.herdr/settings.json`]: "[]" }, ".herdr/settings.json must be a JSON object."],
    [null, project({ deleteBranch: "yes" }), ".herdr/settings.json worktrees.deleteBranch must be true or false."],
    [{ worktrees: { setup: ["make"] } }, {}, "worktrees.setup must be a command."],
    [{ worktrees: { repos: { "code/repo": {} } } }, {}, "worktrees.repos key code/repo must be an absolute path"],
    [{ worktrees: { repos: { "~/code/repo": { directory: "" } } } }, {}, 'worktrees.repos["~/code/repo"].directory must be a non-empty path.'],
  ]) {
    const { worktreeSettings } = harness({ settings, files });
    await assert.rejects(worktreeSettings(repo, "/home/user", null, true), (e) => e.message.includes(message));
  }
});

test("New worktree starts from origin's default branch, runs the setup, then Claude with the first message, in a named space", { skip }, async () => {
  const reply = (command, args) => {
    if (args.includes("symbolic-ref")) return { code: 0, stdout: "origin/main\n" };
    if (args.includes("show-ref")) return { code: 1 };
  };
  const h = harness({ settings: { worktrees: { setup: "direnv allow" } }, reply });
  Object.assign(h.worktree, { text: "me/add-thing", worktrees: await h.worktreeSettings(repo, "/home/user", null, true) });
  h.worktree.message.set_value("add the thing");
  h.worktree.spaceName.set_value("Thing");
  assert.equal(await h.worktree.create({}), "");
  const add = h.executions.find((e) => e.args[0] === "worktree");
  assert.deepEqual(add.args, ["worktree", "add", "--no-track", "-b", "me/add-thing", "/home/user/.herdr/worktrees/repo/me-add-thing", "origin/main"]);
  assert.ok(h.executions.some((e) => e.args.join(" ") === "fetch --quiet origin main"));
  const [[command, args]] = h.writes;
  assert.equal(command, "space.new");
  assert.equal(args.name, "Thing");
  assert.equal(args.task, "add the thing");
  assert.deepEqual(args.argv.slice(0, 2), ["/bin/sh", "-c"]);
  assert.ok(args.argv[2].includes("direnv allow"));
  assert.deepEqual(args.argv.slice(3), ["sh", repo.main, "/home/user/.herdr/worktrees/repo/me-add-thing", "me/add-thing", "claude"]);
});

test("without a first message New worktree opens a plain shell, and Linear's props pass through", { skip }, async () => {
  const plain = harness();
  Object.assign(plain.worktree, { text: "x", worktrees: await plain.worktreeSettings(repo, "/home/user", null, true) });
  await plain.worktree.create({});
  assert.equal(plain.writes[0][1].argv, undefined);
  assert.equal(plain.writes[0][1].task, undefined);
  assert.equal(plain.writes[0][1].name, "");

  const linear = harness({ extra: { branch: "me/abc-1-x", argv: ["claude"], task: "Use the linear-work skill", tab: "ABC-1", repoSpace: true },
    spaceList: [{ id: "s0", folder: repo.main, machine: null, tabs: [] }] });
  Object.assign(linear.worktree, { text: "me/abc-1-x", worktrees: await linear.worktreeSettings(repo, "/home/user", null, true) });
  linear.worktree.message.set_value(linear.prefilled(linear.globals.props()));
  await linear.worktree.create({});
  assert.deepEqual(linear.writes, [["space.new", { name: "", folder: "/home/user/.herdr/worktrees/repo/me-abc-1-x", machine: "", tab: "ABC-1", argv: ["claude"], task: "Use the linear-work skill" }]]);
});

test("the branch is suggested from the first message until it is typed by hand", { skip }, async () => {
  const h = harness({ reply: (command) => (command === "claude" ? { code: 0, stdout: "add-thing\n" } : undefined) });
  Object.assign(h.worktree, { worktrees: { branchPrefix: "me/" } });
  let later;
  const cx = { notify() {}, timer: { after: (_ms, f) => { later = f; } }, spawn: (f) => { later = f; } };
  h.worktree.message.set_value("add the thing please");
  h.worktree.suggest(cx);
  later(cx);
  await later(cx);
  assert.equal(h.worktree.text, "me/add-thing");
  assert.equal(h.worktree.input.value(), "me/add-thing");
  const claude = h.executions.find((e) => e.command === "claude");
  assert.ok(claude.args.includes("haiku"));
  assert.equal(claude.args.at(-1), "add the thing please");

  h.worktree.text = "mine";
  h.worktree.spaceName.set_value("Mine");
  h.executions.length = 0;
  h.worktree.suggest(cx);
  assert.equal(h.executions.length, 0);
});

test("the space is named with the branch, until it is typed by hand, and claude logs in with the person's settings", { skip }, async () => {
  const h = harness({ reply: (command) => (command === "claude" ? { code: 0, stdout: "**branch:** fix-admin-login\nspace: \"Corriger login admin\"\n" } : undefined) });
  Object.assign(h.worktree, { worktrees: { branchPrefix: "me/" } });
  let later;
  const cx = { notify() {}, timer: { after: (_ms, f) => { later = f; } }, spawn: (f) => { later = f; } };
  h.worktree.message.set_value("corriger le login admin");
  h.worktree.suggest(cx);
  later(cx);
  await later(cx);
  assert.equal(h.worktree.text, "me/fix-admin-login");
  assert.equal(h.worktree.spaceName.value(), "Corriger login admin");
  const args = h.executions.find((e) => e.command === "claude").args;
  assert.equal(args[args.indexOf("--setting-sources") + 1], "user");

  h.worktree.spaceName.set_value("Mine");
  h.worktree.suggest(cx);
  later(cx);
  await later(cx);
  assert.equal(h.worktree.spaceName.value(), "Mine");
});

test("the agent and the branch namer come from worktrees.agent and worktrees.branchAgent", { skip }, async () => {
  const h = harness({ settings: { worktrees: { agent: ["codex"], branchAgent: ["namer", "-q"] } }, reply: (command) => (command === "namer" ? { code: 0, stdout: "fix-it\n" } : undefined) });
  Object.assign(h.worktree, { text: "x", worktrees: await h.worktreeSettings(repo, "/home/user", null, true) });
  h.worktree.message.set_value("fix it");
  await h.worktree.create({});
  assert.deepEqual(h.writes[0][1].argv, ["codex"]);
  assert.equal(h.worktree.namer("fix it").at(-1).endsWith("\n\nfix it"), true);
  assert.deepEqual(h.worktree.namer("fix it").slice(0, 2), ["namer", "-q"]);

  const other = harness({ settings: { worktrees: { agent: ["codex"] } } });
  other.worktree.worktrees = await other.worktreeSettings(repo, "/home/user", null, true);
  assert.equal(other.worktree.namer("fix it"), null);
  const wrong = harness({ settings: { worktrees: { agent: "codex" } } });
  await assert.rejects(wrong.worktreeSettings(repo, "/home/user", null, true), /worktrees.agent must be a list of strings/);
});

test("a locked worktree needs Enter twice, then goes with --force --force and takes its branch along", { skip }, async () => {
  const linked = { ...repo, top: "/home/user/code/repo/.claude/worktrees/x", linked: true };
  const reply = (command, args) => (args.includes("--absolute-git-dir") ? { code: 0, stdout: "/home/user/code/repo/.git/worktrees/x\n" } : undefined);
  const h = harness({ extra: { action: "remove", space: "s1" }, reply, files: { "/home/user/code/repo/.git/worktrees/x/locked": '{"owner":"supacode"}\n' },
    spaceList: [{ id: "s1", name: "x", tabs: [] }] });
  Object.assign(h.worktree, { repo: linked, worktrees: { teardown: [], setup: [] }, branch: { name: "x", unpushed: false } });
  assert.equal(await h.worktree.remove(), "It's locked by supacode. Enter again overrides the lock and removes it.");
  assert.equal(h.writes.length, 0);
  assert.equal(await h.worktree.remove(), "");
  assert.deepEqual(h.executions.at(-1).args, ["worktree", "remove", "--force", "--force", linked.top]);
  assert.deepEqual(h.writes, [["space.close", { id: "s1", confirmed: true }]]);
  await h.worktree.deleteBranch();
  assert.deepEqual(h.executions.at(-1).args, ["branch", "-D", "x"]);
  assert.match(textOf(h.worktree.render({}).node), /Deletes branch x too\..*It's locked by supacode: removing it overrides the lock\./s);
});

test("a failing teardown keeps the checkout until Enter again", { skip }, async () => {
  const linked = { ...repo, top: "/home/user/code/repo/.claude/worktrees/x", linked: true };
  let fail = true;
  const h = harness({ extra: { action: "remove", space: "s1" }, spaceList: [{ id: "s1", name: "x", tabs: [] }],
    reply: (command) => (command === "/bin/sh" && fail ? { code: 2, stderr: "compose: down failed" } : undefined) });
  Object.assign(h.worktree, { repo: linked, worktrees: { teardown: ["docker compose down"], setup: [] } });
  const error = await h.worktree.remove();
  assert.match(error, /^Teardown failed \(exit 2\), nothing was removed\.\ncompose: down failed\nEnter again removes it without the teardown\.$/);
  assert.ok(!h.executions.some((e) => e.args.includes("remove")));
  fail = false;
  assert.equal(await h.worktree.remove(), "");
  assert.deepEqual(h.executions.at(-1).args, ["worktree", "remove", linked.top]);
});

test("New space starts where the focused terminal is, in every menu", { skip }, () => {
  const spaceList = [{ id: "s1", active: true, folder: "/home/user", machine: null, tabs: [{ id: "t1" }] }];
  const paneList = [{ tab: "t1", cwd: "/home/user/code/repo/src", focused: true }];
  const want = { folder: "/home/user/code/repo/src", machine: "" };
  const { globals } = harness({ spaceList, paneList });
  for (const [mod, file] of [["menu"], ["new-menu"], ["sheet-side", "spaces.js"]]) {
    const here = new Function(...Object.keys(globals), `${sourceOf(mod, file)}; return here;`)(...Object.values(globals));
    assert.deepEqual(here(), want, mod);
  }
  const items = new Function(...Object.keys(globals), `${sourceOf("menu")}; return items;`)(...Object.values(globals));
  assert.deepEqual(items({}).find(([label]) => label === "New space")[2], want);
});

test("statusbar: issue ids from the branch, publishing only on change, merge request mapping", { skip }, () => {
  const source = readFileSync(join(built, "mods/workspace-status/context.js"), "utf8").replace(/^import .*;\n/gm, "").replace(/^export /gm, "");
  const { issueCandidates, shouldPublish, merged, mrOf } = new Function("exec", "appHome", "shared", "setShared", `${source}; return { issueCandidates, shouldPublish, merged, mrOf };`)();
  assert.deepEqual(issueCandidates("florentg/abc-663-dev-data-ids"), ["ABC-663"]);
  assert.deepEqual(issueCandidates("main"), []);
  assert.deepEqual(issueCandidates("eng-12-and-ops-3"), ["ENG-12", "OPS-3"]);
  const entry = { branch: "b", fetchedAt: 1000, mr: null, issue: null, gitlab: null };
  assert.equal(shouldPublish(null, entry, 1000), true);
  assert.equal(shouldPublish(entry, { ...entry, fetchedAt: 5000 }, 5000), false);
  assert.equal(shouldPublish(entry, { ...entry, fetchedAt: 70000 }, 70000), true);
  assert.equal(shouldPublish(entry, { ...entry, issue: { id: "X-1" }, fetchedAt: 2000 }, 2000), true);
  const day = 24 * 60 * 60 * 1000;
  assert.deepEqual(Object.keys(merged({ old: { fetchedAt: 0 }, kept: { fetchedAt: day } }, "/r", entry, day + 10)), ["kept", "/r"]);
  const mr = mrOf({ iid: "58284", title: "t", webUrl: "u", draft: true, sourceBranch: "s", targetBranch: "m", diffHeadSha: "h",
    headPipeline: { status: "RUNNING", path: "/g/p/-/pipelines/1" }, resolvableDiscussionsCount: 3, resolvedDiscussionsCount: 1,
    diffRefs: { baseSha: "b", headSha: "h", startSha: "s" } }, "gitlab.com");
  assert.equal(mr.iid, 58284);
  assert.equal(mr.openThreads, 2);
  assert.deepEqual(mr.pipeline, { status: "running", web_url: "https://gitlab.com/g/p/-/pipelines/1" });
  assert.deepEqual(mr.diff_refs, { base_sha: "b", head_sha: "h", start_sha: "s" });
  assert.equal(mrOf(null, "gitlab.com"), null);
});

test("while it creates, the fields are plain text: nothing can be typed in them", { skip }, async () => {
  const h = harness({ extra: { branch: "me/abc-1-x", name: "ABC-1" } });
  Object.assign(h.worktree, { text: "me/abc-1-x", worktrees: await h.worktreeSettings(repo, "/home/user", null, true) });
  h.worktree.spaceName.set_value("ABC-1");
  h.worktree.input.set_value("me/abc-1-x");
  const inputs = (node) => (node?.input ? 1 : 0) + (node?.children ?? []).reduce((n, c) => n + inputs(c), 0);
  assert.equal(inputs(h.worktree.render({}).node), 4);
  h.worktree.busy = true;
  const busy = h.worktree.render({}).node;
  assert.equal(inputs(busy), 0);
  assert.match(textOf(busy), /me\/abc-1-x/);
  assert.match(textOf(busy), /ABC-1/);
});

test("skills come from their front matter, filtered by the prefix, and a click writes one on its own line", { skip }, () => {
  const h = harness();
  const out = [
    "@@ - /h/.claude/skills/workflow-grill/SKILL.md", "name: workflow-grill", 'description: "Grill a plan"', "disable-model-invocation: true",
    "@@ - /h/.claude/skills/other/SKILL.md", "name: other", "description: x",
    "@@ - /r/.claude/skills/workflow-grill/SKILL.md", "name: workflow-grill", "description: repo copy",
    "@@ - /r/.claude/skills/workflow-ship/SKILL.md", "description: ship it",
    "@@ mine /h/.claude/plugins/cache/m/mine/0.0.1/skills/workflow-idea/SKILL.md", "name: workflow-idea", 'description: "An idea: a decision"',
  ].join("\n");
  const list = h.parseSkills(out);
  assert.deepEqual(list.map((s) => [s.name, s.description, s.invocable]), [["mine:workflow-idea", "An idea: a decision", true], ["other", "x", true], ["workflow-grill", "Grill a plan", false], ["workflow-ship", "ship it", true]]);
  assert.deepEqual(h.withPrefix(list, "workflow-").map((s) => s.name), ["mine:workflow-idea", "workflow-grill", "workflow-ship"]);
  assert.deepEqual(h.withPrefix(list, "mine:").map((s) => s.name), ["mine:workflow-idea"]);
  assert.deepEqual(h.withPrefix(list, "other, workflow-s").map((s) => s.name), ["other", "workflow-ship"]);
  assert.equal(h.withPrefix(list, " ").length, 4);
  assert.deepEqual(h.insertSkill("", 0, "a"), { text: "Use the a skill.\n", at: 17 });
  assert.deepEqual(h.insertSkill("do X", 4, "a"), { text: "do X\nUse the a skill.\n", at: 22 });
  assert.deepEqual(h.insertSkill("do X\nthen Y", 5, "a"), { text: "do X\nUse the a skill.\nthen Y", at: 22 });
  assert.equal(h.firstMessage(" do X \n then Y ", "Issue ABC-1"), "do X \n then Y\n\nIssue ABC-1");
  assert.equal(h.firstMessage("", undefined), undefined);
});

test("Linear asks: the fields come filled in, the issue shows in the message, nothing is made before ⌘↵, then what the message shows goes to the agent", { skip }, async () => {
  const h = harness({ extra: { branch: "me/abc-1-x", name: "ABC-1", ask: true, argv: ["claude"], task: "Issue ABC-1", tab: "ABC-1" } });
  Object.assign(h.worktree, { text: "me/abc-1-x", worktrees: await h.worktreeSettings(repo, "/home/user", null, true) });
  assert.equal(h.worktree.first(), h.worktree.message);
  assert.equal(h.prefilled(h.globals.props()), "\n\nIssue ABC-1");
  assert.equal(h.prefilled({ message: " hi ", task: "Issue ABC-1" }), "\n\nhi\n\nIssue ABC-1");
  assert.equal(h.prefilled({}), "");
  h.worktree.skills = h.parseSkills("@@ /h/s/workflow-grill/SKILL.md\nname: workflow-grill\ndisable-model-invocation: true");
  h.worktree.message.set_value(`look at the logs first${h.prefilled(h.globals.props())}`);
  h.worktree.message.selected_range = () => ({ start: "look at the logs first".length });
  h.worktree.useSkill("workflow-grill", { notify() {}, timer: { after() {} } });
  h.worktree.spaceName.set_value("ABC-1 logs");
  assert.match(textOf(h.worktree.render({}).node), /manual/);
  await h.worktree.create({});
  const [[command, args]] = h.writes;
  assert.equal(command, "space.new");
  assert.equal(args.name, "ABC-1 logs");
  assert.equal(args.task, "look at the logs first\nUse the workflow-grill skill.\n\nIssue ABC-1");
});

test("the sidebar lists the skills Claude can invoke first, then the manual ones under a line", { skip }, () => {
  const h = harness();
  h.worktree.skills = h.parseSkills(["@@ /s/workflow-a/SKILL.md", "name: workflow-a", "disable-model-invocation: true",
    "@@ /s/workflow-b/SKILL.md", "name: workflow-b", "@@ /s/workflow-c/SKILL.md", "name: workflow-c"].join("\n"));
  const text = textOf(h.worktree.skillsView({}).node);
  assert.ok(text.indexOf("workflow-b") < text.indexOf("workflow-c"));
  assert.ok(text.indexOf("workflow-c") < text.lastIndexOf("manual"));
  assert.ok(text.lastIndexOf("manual") > text.indexOf("workflow-a") - 20 && text.indexOf("workflow-c") < text.indexOf("workflow-a"));
});

test("a worktree's space nests under the space New worktree was opened from, else under its repo's first", { skip }, async () => {
  const app = { name: "app", main: "/home/user/dev/app", top: "/home/user/dev/app", linked: false };
  const spaceList = [
    { id: "A", folder: app.main, machine: null, tabs: [] },
    { id: "B", folder: app.main, machine: null, tabs: [] },
  ];
  spaceList.forEach((s) => { s.name = "app"; });
  const reply = (command, args) => (args.includes("show-ref") ? { code: 1 } : undefined);
  const h = harness({ spaceList, extra: { space: "B" }, reply });
  Object.assign(h.worktree, { repo: app, text: "fix-b", worktrees: await h.worktreeSettings(app, "/home/user", null, true) });
  const roots = spaceList.map((x, n) => ({ id: x.id, label: `app · space ${n + 1}`, folder: app.main, repo: app }));
  Object.assign(h.worktree, { roots, loaded: app, loadedFolder: app.main, ready: true });
  assert.match(textOf(h.worktree.render({}).node), /under app · space 2 ▾/);
  h.worktree.parentMenu = true;
  assert.match(textOf(h.worktree.render({}).node), /▾ .*app · space 1 .*✓ app · space 2/);
  assert.equal(h.worktree.parent(), "B");
  const fromA = harness({ spaceList, extra: { space: "A" }, reply });
  Object.assign(fromA.worktree, { repo: app, worktrees: h.worktree.worktrees, roots, loaded: app });
  assert.equal(fromA.worktree.parent(), "A");
  assert.equal(await h.worktree.create({}), "");
  const path = h.writes[0][1].folder;
  assert.deepEqual(h.store["worktree.parents"], { [JSON.stringify([null, path])]: "B" });

  // From that worktree's space, the next one takes its parent.
  const inner = harness({ spaceList, extra: { space: "W1" }, reply });
  inner.store["worktree.parents"] = { ...h.store["worktree.parents"] };
  Object.assign(inner.worktree, { repo: { ...app, top: path, linked: true }, text: "fix-c", worktrees: h.worktree.worktrees });
  assert.equal(await inner.worktree.create({}), "");
  const path2 = inner.writes[0][1].folder;
  assert.equal(inner.store["worktree.parents"][JSON.stringify([null, path2])], "B");

  // The sidebar: W1 and W2 under B, W3 (no parent) under A, the first app space.
  const common = JSON.stringify([null, `${app.main}/.git`]);
  const sp = [...spaceList, { id: "W1", folder: path, machine: null, tabs: [] }, { id: "W2", folder: path2, machine: null, tabs: [] },
    { id: "W3", folder: "/home/user/elsewhere", machine: null, tabs: [] }];
  const store = inner.store;
  const g = {
    ...inner.globals, spaces: () => structuredClone(sp), panes: () => [], machines: () => [{ name: null, layout: "ready" }],
    ScrollHandle: class {}, watchFolder: async () => [], layout: () => ({}), hc: async () => ({}), shared: (k) => store[k], setShared: (k, v) => { store[k] = v; },
  };
  const moves = [];
  g.run = (command, args) => moves.push([command, args]);
  const s = spaceListOf(g);
  Object.assign(s, { shown: new Set(sp.map((w) => w.id)), born: {}, git: {} });
  for (const w of sp) s.git[JSON.stringify([null, w.folder])] = { repo: common, linked: w.id.startsWith("W") };
  const out = s.ordered(sp, [{ name: null, layout: "ready" }]);
  assert.deepEqual(out.map((r) => r.w.id), ["A", "W3", "B", "W1", "W2"]);
  assert.deepEqual(out.map((r) => r.tree), [false, true, false, true, true]);
});

test("New worktree lists every root space; picking one makes the worktree in its repo, with its settings, under it", { skip }, async () => {
  const app = { name: "app", main: "/home/user/dev/app", top: "/home/user/dev/app", linked: false };
  const other = { name: "other", main: "/home/user/dev/other", top: "/home/user/dev/other", linked: false };
  const spaceList = [
    { id: "A", name: "app", folder: app.main, machine: null, tabs: [], active: false },
    { id: "B", name: "app", folder: app.main, machine: null, tabs: [], active: true },
    { id: "C", name: "other", folder: other.main, machine: null, tabs: [], active: false },
  ];
  const reply = (command, args) => (args.includes("show-ref") ? { code: 1 } : undefined);
  const files = { [`${app.main}/.herdr/settings.json`]: JSON.stringify({ worktrees: { directory: "~/dev/app/.claude/worktrees" } }) };
  const linear = { folder: app.main, branch: "fix-x", repoSpace: true, ask: true };
  const h = harness({ spaceList, extra: linear, reply, files });
  const roots = [
    { id: "A", label: "app · space 1", folder: app.main, repo: app },
    { id: "B", label: "app · space 2", folder: app.main, repo: app },
    { id: "C", label: "other · space 3", folder: other.main, repo: other },
  ];
  Object.assign(h.worktree, { repo: app, text: "fix-x", worktrees: await h.worktreeSettings(app, "/home/user", null, true), roots, loaded: app, loadedFolder: app.main, ready: true });
  // From Linear (no space): the shown one, B.
  assert.equal(h.worktree.parent(), "B");
  h.worktree.parentMenu = true;
  assert.match(textOf(h.worktree.render({}).node), /other · space 3 ~\/dev\/other/);

  const cx = { notify() {}, spawn: (f) => f(cx), timer: { after: (_ms, f) => f() } };
  await h.worktree.pickRoot(roots[2], cx);
  assert.equal(h.worktree.repo, other);
  assert.equal(h.worktree.parent(), "C");
  assert.match(textOf(h.worktree.render({}).node), /New worktree of other/);
  assert.equal(await h.worktree.create({}), "");
  const made = h.writes.at(-1)[1].folder;
  assert.ok(!made.startsWith(app.main), made);
  assert.deepEqual(h.store["worktree.parents"], { [JSON.stringify([null, made])]: "C" });

  // Back on app: its own settings, under .claude/worktrees.
  await h.worktree.pickRoot(roots[0], cx);
  assert.equal(h.worktree.repo, app);
  h.worktree.text = "fix-y";
  assert.equal(await h.worktree.create({}), "");
  assert.match(h.writes.at(-1)[1].folder, /^\/home\/user\/dev\/app\/\.claude\/worktrees\//);
  assert.equal(h.store["worktree.parents"][JSON.stringify([null, h.writes.at(-1)[1].folder])], "A");
});

test("a worktree's space menu has Move under…, listing its repo's other main checkouts; a pick sets its parent", { skip }, async () => {
  const app = "/home/user/dev/app", wt = `${app}/.claude/worktrees/fix`;
  const sp = [
    { id: "A", name: "app-poc", folder: "/home/user/dev/elsewhere", machine: null, tabs: [{ id: "ta" }] },
    { id: "B", name: "app-as-usual", folder: app, machine: null, tabs: [{ id: "tb" }] },
    { id: "H", name: "herdr", folder: "/home/user/dev/herdr", machine: null, tabs: [{ id: "th" }] },
    { id: "W", name: "fix", folder: wt, machine: null, tabs: [{ id: "tw" }] },
  ];
  const ps = [{ tab: "ta", cwd: app }, { tab: "tb", cwd: app }, { tab: "th", cwd: "/home/user/dev/herdr" }, { tab: "tw", cwd: wt }];
  const store = { "worktree.parents": { [JSON.stringify([null, wt])]: "A" } };
  const git = (cwd, args) => {
    const repo = cwd.startsWith(app) ? app : cwd;
    return { code: 0, stdout: args.includes("--show-toplevel") ? cwd : `${repo}/.git`, stderr: "" };
  };
  const overlays = [];
  const g = {
    View: class {}, div: element, svg: element, v_flex: element, h_flex: element,
    run: () => {}, props: () => ({ tab: "space", target: { id: "W" }, overlay: "o" }), closeOverlay: () => {}, openOverlay: (o) => overlays.push(o),
    theme: () => ({}), keys: () => [], terminals: () => [], spaces: () => structuredClone(sp), panes: () => ps,
    exec: async (_c, args, o) => git(o.cwd, args), shared: (k) => store[k], setShared: (k, v) => { store[k] = v; },
  };
  const Menu = new Function(...Object.keys(g), `${sourceOf("menu")}; return Menu;`)(...Object.values(g));
  const m = new Menu();
  const tasks = [];
  const cx = { focus_handle: () => ({ focus() {} }), notify() {}, spawn: (f) => tasks.push(f(cx)) };
  m.init({}, cx);
  await Promise.all(tasks);
  const labels = () => m.list().map((it) => it[0]);
  assert.ok(labels().includes("Move under…"));
  m.choose(labels().indexOf("Move under…"), cx);
  assert.deepEqual(labels(), ["← Back", "✓ app-poc · space 1", "app-as-usual · space 2"]);
  m.choose(2, cx);
  assert.equal(store["worktree.parents"][JSON.stringify([null, wt])], "B");
});

test("each space's row ends with its own agents' state, Needs you when blocked, a worktree's too; the tooltip names them", { skip }, () => {
  const sp = [
    { id: "A", name: "app", folder: "/home/user/dev/app", machine: null, tabs: [], active: true, status: "working" },
    { id: "W", name: "fix", folder: "/home/user/dev/app/.claude/worktrees/fix", machine: null, tabs: [], active: false, status: "blocked" },
    { id: "S", name: "shells", folder: "/home/user", machine: null, tabs: [], active: false, status: null },
  ];
  const list = [
    { space: "A", status: "working", pane_name: null, tab_name: "og tags", title: "claude" },
    { space: "W", status: "blocked", pane_name: "docs nav", tab_name: "1", title: "claude" },
    { space: "W", status: "idle", pane_name: null, tab_name: "2", title: "codex" },
  ];
  const g = {
    View: class {}, div: element, svg: element, v_flex: element, h_flex: element, ScrollHandle: class {},
    spaces: () => structuredClone(sp), panes: () => [], agents: () => structuredClone(list), machines: () => [{ name: null, layout: "ready" }],
    run: () => {}, openOverlay: () => {}, exec: async () => ({ code: 0, stdout: "", stderr: "" }), hc: async () => ({}), theme: () => ({}),
    shared: () => undefined, setShared: () => {}, watchFolder: async () => [], window: () => ({ platform: "macos" }), layout: () => ({}),
  };
  const s = spaceListOf(g);
  const dot = (id) => {
    const find = (n) => (n?.id === `state-${id}` ? n : (n?.children ?? []).map(find).find(Boolean));
    const w = sp.find((x) => x.id === id);
    return find(s.row({ w, i: 0, g: null, tree: id === "W" ? true : false }, {}, "#000", -1, sp).node);
  };
  assert.equal(dot("A").tooltip, "og tags · working");
  assert.equal(dot("W").tooltip, "docs nav · needs you");
  assert.equal(dot("S"), undefined);
  // Blocked: "Needs you" on the row, as in the agents list; working: no words.
  assert.match(textOf(s.row({ w: sp[1], i: 1, g: null, tree: true }, {}, "#000", -1, sp).node), /Needs you/);
  assert.doesNotMatch(textOf(s.row({ w: sp[0], i: 0, g: null, tree: false }, {}, "#000", -1, sp).node), /Needs you/);
  // No branch on the right, even one the name doesn't say; ahead/behind and another repo's name stay.
  const tail = (w, tree) => textOf(s.row({ w, i: 0, g: { name: "app", branch: "me/fix", ahead: 2, behind: 0 }, tree }, {}, "#000", -1, sp).node);
  assert.doesNotMatch(tail(sp[1], true), /me\/fix/);
  assert.match(tail({ ...sp[0], name: "poc" }, null), /app/);
  assert.match(tail(sp[0], null), /\u21912/);
});
