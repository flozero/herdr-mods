import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea, TextView, ScrollHandle } from "gpui-base";
import { theme, props, closeOverlay, run, spaces, panes, focused, terminals, exec, hc, appHome, home, nextCommand, window as appWindow } from "herdr";
import * as fs from "fs/promises";
import * as api from "./api.js";
import { FILTERS, FILTER_LABEL, PERIODS, SORTS, SORT_LABEL, PRIORITIES, STATUS_CHOICES, queryFor, whoLabel, target, shortIdsIn, statusText, ago, count, issueBranch } from "./sentry.js";
import { inRepo, frameGroups } from "./detail.js";
import { workTask, askTask } from "./prompts.js";
import * as Places from "./places.js";
import { Store } from "./store.js";
import { agentArgv, agentName, askArgv } from "./agent.js";
import { keyLabels } from "./kbd.js";

const BASE = "mods/sentry";
const ICON = `${BASE}/icons`;
const CLI = () => `${appHome()}/${BASE}/cli/sentry-me.mjs`;
const STORE = new Store(`${appHome()}/${BASE}/.cache`, exec);
const LEVEL = { fatal: "#c4314b", error: "#e5484d", warning: "#f5a524", info: "#3b82f6", debug: "#8b8d98" };
const SUB = { new: "#3b82f6", regressed: "#f5a524", escalating: "#e5484d" };
const URGENT = "#eb5757";
const MONO = "JetBrains Mono";
const SIDEBAR_W = 290, NARROW = 760;
const DAY = 86400000;
const DETAILS_MAX = 40, LISTS_MAX = 24;
const SENTRY_WRITES = ["update_issue", "add_issue_note", "link_issue", "unlink_issue", "analyze_issue_with_seer"];
const ASK_DENY = [
  "Edit", "Write", "NotebookEdit",
  "Bash(git commit:*)", "Bash(git push:*)", "Bash(git checkout:*)", "Bash(git switch:*)", "Bash(git reset:*)",
  "Bash(git stash:*)", "Bash(git rebase:*)", "Bash(git merge:*)", "Bash(glab mr note:*)", "Bash(glab api:*)",
  ...["update_*", "add_*", "link_*", "unlink_*", "create_*", "delete_*", "analyze_*"].flatMap((p) => [
    `Bash(node ~/.config/herdr-app/mods/sentry/cli/sentry-me.mjs call ${p})`, `Bash(node ${appHome()}/${BASE}/cli/sentry-me.mjs call ${p})`]),
  ...SENTRY_WRITES.map((x) => `mcp__sentry__${x}`),
  "mcp__linear-me__save_comment", "mcp__linear-me__save_issue", "mcp__linear-me__delete_comment",
];
const ERR = {
  auth: "Sentry isn't connected", forbidden: "Sentry refused: you don't have the right", missing: "Not found in Sentry",
  rate: "Sentry is rate limiting: try again in a minute", network: "Couldn't reach Sentry",
};
const stop = (_e, cx) => cx.stop_propagation();
const load = (k, d) => STORE.get(k, d);
const save = (k, v) => STORE.set(k, v);
let platform;
const kbd = (text) => keyLabels(text, (platform ??= appWindow()?.platform));
const tilde = (p) => String(p ?? "").replace(home(), "~");

export default class Sentry extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.config = { org: "", team: "", environment: "", repo: "", worktreeRepo: "", worktreeMod: "my-worktree", branchPrefix: null,
      agent: ["claude"], agentName: null, agentAskArgs: null, refreshSeconds: 120, taskContext: true, terminalIssues: true };
    this.origin = props()?.origin ?? null;
    this.org = null; this.me = null; this.teams = []; this.projects = [];
    this.who = "me"; this.filter = "unresolved"; this.period = "14d"; this.sort = "date"; this.query = "";
    this.lists = {}; this.details = {}; this.found = [];
    this.mode = "list"; this.stack = []; this.sel = 0;
    this.loading = new Set(); this.status = null; this.errors = [];
    this.connected = null; this.connecting = false;
    this.pending = new Map(); this.saveSeq = 0; this.saveCount = 0; this.saveChain = Promise.resolve(); this.saveErrors = [];
    this.pop = null; this.popSel = 0; this.actionsOpen = false; this.picker = null; this.pick = null;
    this.shortcuts = false; this.typing = false; this.composing = false; this.noteFor = null;
    this.openGroups = {}; this.crumbsAll = {}; this.repos = {}; this.askers = {};
    this.width = 1000;
    this.listScroll = ScrollHandle.new();

    this.findInput = InputState.new({ placeholder: "Search, or paste an issue id or link" });
    this.findInput.on("submit", (_e, cx) => this.submit(cx));
    this.findInput.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
    this.findInput.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    this.pickInput = InputState.new({ placeholder: "" });
    this.pickInput.on("change", (_e, cx) => { if (this.picker) this.picker.sel = 0; if (this.pop) this.popSel = 0; cx.notify(); });
    this.pickInput.on("submit", (_e, cx) => this.pickEnter(cx));
    this.pickInput.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
    this.pickInput.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    this.note = TextareaState.new({ rows: 3 });
    this.note.set_auto_grow(3, 12);
    this.note.on("change", (_e, cx) => cx.notify());
    this.note.on("submit", (e, cx) => { if (e?.secondary) this.sendNote(cx); });
    this.note.on("focus", (_e, cx) => { this.composing = true; cx.notify(); });
    this.note.on("blur", (_e, cx) => { this.composing = false; cx.notify(); });

    cx.spawn(async (cx) => {
      const termText = this.readTerminal();
      await this.loadConfig();
      api.setRunner((calls) => this.cli(null, calls));
      await STORE.load();
      this.org = load("org", null); this.me = load("me", null);
      this.teams = load("teams", []); this.projects = load("projects", []);
      this.lists = load("lists", {}); this.details = load("details", {});
      const prefs = load("prefs", {});
      this.who = prefs.who ?? (this.config.team ? `team:${this.config.team}` : "me");
      if (FILTERS.includes(prefs.filter)) this.filter = prefs.filter;
      if (PERIODS.includes(prefs.period)) this.period = prefs.period;
      if (SORTS.includes(prefs.sort)) this.sort = prefs.sort;
      const given = String(props()?.open ?? "");
      const opening = given && given !== "current" ? target(given, this.org?.webUrl) : null;
      if (opening?.issueId) this.openDetail(opening.issueId, cx);
      this.connected = await this.isConnected();
      cx.notify();
      if (!this.connected) return;
      await this.ensureOrg(cx);
      if (!this.org) return;
      if (this.config.terminalIssues !== false) {
        this.found = shortIdsIn([...(props()?.texts ?? []), await termText], this.projects);
        cx.notify();
      }
      if (given === "current") this.openCurrent(cx);
      else if (opening && !opening.issueId) this.openTarget(opening, cx);
      const shown = this.shownId();
      if (shown) await this.loadDetail(cx, shown);
      await this.load(cx);
      this.fetchFound(cx);
      await this.loadMeta(cx);
    });
    cx.timer.every(2000, () => { STORE.flush(); });
    cx.timer.every(Math.max(30, Number(this.config.refreshSeconds) || 120) * 1000, (cx) => { if (this.org && !this.saveCount) this.load(cx); });
    cx.timer.after(300, () => { if (!this.typing) this.handle.focus(); });
    this.focusUntil = Date.now() + 2000;
    cx.timer.every(250, () => this.keepFocus());
    cx.spawn(async (cx) => {
      let burst = 0, since = Date.now();
      for (;;) {
        let c;
        try { c = await nextCommand(); } catch { return; }
        if (c === undefined || c === null || c === "") return;
        if (Date.now() - since > 1000) { burst = 0; since = Date.now(); }
        if (++burst > 50) return;
        const [name, arg] = String(c).split(/[:\s]+/, 2);
        if (name === "refresh") this.reload(cx);
        else if (name === "close") this.dismiss();
        else if (name === "search") this.findInput.focus();
        else if (name === "current") this.openCurrent(cx);
        else if (name === "open" && arg) this.openTarget(target(arg, this.org?.webUrl) ?? { issueId: arg.toUpperCase() }, cx);
        cx.notify();
      }
    });
  }

  keepFocus() {
    if (props()?.overlay || this.typing || this.composing) return;
    const f = focused();
    const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
    const was = this.lastPane;
    this.lastPane = pane?.pane ?? null;
    if (this.handle.is_focused()) {
      if (pane?.mod === "sentry") this.myPane = pane.pane;
      return;
    }
    const all = panes().filter((p) => p.mod === "sentry");
    const own = this.myPane ?? (all.length === 1 ? all[0].pane : null);
    if (own && pane?.pane === own && was !== own) this.focusUntil = Date.now() + 1500;
    const mine = own ?? (pane?.mod === "sentry" ? pane.pane : null);
    if (mine && pane?.pane === mine && Date.now() < (this.focusUntil ?? 0)) this.handle.focus();
  }

  focusMain() { this.typing = false; this.composing = false; this.handle.focus(); }

  async loadConfig() {
    try { Object.assign(this.config, JSON.parse(await fs.readFile(`${appHome()}/${BASE}/config.json`, "utf8"))); } catch {}
  }

  agentName() { return agentName(this.config); }

  async readTerminal() {
    const term = this.origin?.terminal ?? focused()?.terminal;
    if (!term) return "";
    try { const r = await hc(["read", term, "--lines", "300"]); return r.code === 0 ? r.stdout : ""; } catch { return ""; }
  }

  async cli(tool, args) {
    const dir = `${appHome()}/${BASE}/.cache`;
    const file = `${dir}/call-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
    let r;
    try {
      await exec("sh", ["-c", 'mkdir -p "$1" && chmod 700 "$1"', "sh", dir]);
      await fs.writeFile(file, JSON.stringify(args));
      r = await exec("node", [CLI(), ...(tool ? ["call", tool] : ["batch"]), `@${file}`], { timeout: 90000 });
    } finally {
      await exec("rm", ["-f", file]).catch(() => {});
    }
    let out = null;
    try { out = JSON.parse(String(r.stdout).trim().split("\n").pop()); } catch {}
    if (!out?.ok) throw new Error(out?.error ?? (r.stderr || r.stdout || "sentry-me failed").trim());
    return out.value;
  }

  async isConnected() {
    const r = await exec("node", [CLI(), "status"]).catch(() => null);
    try { return JSON.parse(r?.stdout ?? "").connected === true; } catch { return false; }
  }

  async call(cx, label, fn) {
    this.loading.add(label); cx.notify();
    try {
      const r = await fn();
      if (this.status?.level === "error") this.status = null;
      return r;
    } catch (e) {
      this.logError(label, e);
      const kind = api.errorKind(e?.message ?? e);
      if (kind === "auth") this.connected = false;
      this.status = { text: ERR[kind] ? `${ERR[kind]} · ${e?.message ?? e}` : String(e?.message ?? e), level: "error", kind };
      return undefined;
    } finally {
      this.loading.delete(label); cx.notify();
    }
  }

  logError(label, e) {
    const detail = [String(e?.message ?? e), e?.stack].filter(Boolean).join("\n");
    this.errors = [...this.errors.slice(-19), { at: new Date().toISOString(), label, detail }];
  }

  errorReport() { return this.errors.map((x) => `[${x.at}] ${x.label}\n${x.detail}`).join("\n\n"); }

  say(text, cx, level = "info") {
    if (level === "error") this.logError("say", text);
    this.status = { text, level };
    cx.notify();
    if (level !== "error") cx.timer.after(4000, (cx) => { if (this.status?.text === text) { this.status = null; cx.notify(); } });
  }

  async ensureOrg(cx) {
    const fresh = this.org && this.me && (!this.config.org || this.org.slug === this.config.org) && Date.now() - load("orgAt", 0) < DAY;
    if (fresh) return;
    const got = await this.call(cx, "org", () => api.start(this.config.org));
    if (!got?.org) { if (got) this.say("No Sentry organization for this account", cx, "error"); return; }
    this.org = got.org; this.me = got.me ?? this.me;
    save("org", this.org); save("me", this.me); save("orgAt", Date.now());
  }

  async loadMeta(cx) {
    if (!this.org || Date.now() - load("metaAt", 0) < DAY && this.projects.length) return;
    const [teams, projects] = await Promise.all([
      this.call(cx, "teams", () => api.teams(this.org)),
      this.call(cx, "projects", () => api.projects(this.org)),
    ]);
    if (teams) { this.teams = teams; save("teams", teams); }
    if (projects) { this.projects = projects; save("projects", projects); }
    if (teams && projects) save("metaAt", Date.now());
    cx.notify();
  }

  listKey() { return `${this.who}|${this.filter}|${this.period}|${this.sort}|${this.query}`; }

  issues() { return this.lists[this.listKey()] ?? []; }

  rows() {
    const list = this.issues();
    const top = this.query ? [] : this.found.map((id) => this.details[id]?.issue ?? list.find((x) => x.shortId === id)).filter(Boolean);
    const seen = new Set(top.map((x) => x.shortId));
    return [...top.map((issue) => ({ issue, found: true })), ...list.filter((x) => !seen.has(x.shortId)).map((issue) => ({ issue }))];
  }

  async load(cx) {
    if (!this.org) return;
    const key = this.listKey();
    const got = await this.call(cx, `list:${key}`, () => api.search(this.org, {
      query: queryFor(this.filter, this.who, this.config, this.query), sort: this.sort, period: this.period,
    }));
    if (!got) return;
    this.lists[key] = got.map((i) => this.overlay(i));
    if (key === this.listKey()) this.sel = Math.min(this.sel, Math.max(0, this.rows().length - 1));
    const keep = Object.entries(this.lists).filter(([k]) => !k.split("|")[4]).slice(-LISTS_MAX);
    save("lists", Object.fromEntries(keep));
    cx.notify();
  }

  async fetchFound(cx) {
    const missing = this.found.filter((id) => !this.details[id]?.issue && !this.issues().some((x) => x.shortId === id));
    if (!missing.length || !this.org) return;
    const got = await this.call(cx, "found", () => api.issues(this.org, missing));
    for (const i of got ?? []) this.details[i.shortId] = { ...(this.details[i.shortId] ?? {}), issue: i, at: 0 };
    this.found = this.found.filter((id) => this.details[id]?.issue || this.issues().some((x) => x.shortId === id));
    cx.notify();
  }

  async loadDetail(cx, id, force = false) {
    if (!this.org || !id) return;
    const had = this.details[id];
    if (!force && had?.exceptions && Date.now() - (had.at ?? 0) < 60000) return;
    const d = await this.call(cx, `issue:${id}`, () => api.detail(this.org, { issueId: id }));
    if (!d?.issue) return;
    d.issue = this.overlay(d.issue);
    d.activity = [...(d.activity ?? []), ...(had?.activity ?? []).filter((a) => a.pending)];
    this.details[d.issue.shortId] = { ...d, found: had?.found ?? {} };
    this.patchLists(d.issue.shortId, d.issue);
    this.remember();
    cx.notify();
    this.resolveFrames(cx, d.issue.shortId);
  }

  remember() {
    const ids = Object.keys(this.details).sort((a, b) => (this.details[b].at ?? 0) - (this.details[a].at ?? 0)).slice(0, DETAILS_MAX);
    save("details", Object.fromEntries(ids.map((id) => [id, this.details[id]])));
  }

  repoFolders() {
    const f = focused();
    return Places.localFolders([this.origin?.cwd, f?.cwd, this.config.worktreeRepo || this.config.repo ? String(this.config.worktreeRepo || this.config.repo).replace(/^~(?=\/|$)/, home()) : null]);
  }

  async repoFor(id) {
    const d = this.details[id];
    const project = d?.issue?.project ?? "";
    const rels = (d?.exceptions ?? []).flatMap((e) => e.frames.map((f) => f.rel)).filter(Boolean);
    const known = this.repos[project];
    if (known) return { ...known, found: { ...(d?.found ?? {}), ...(await Places.filesIn(known.folder, rels)) } };
    const repo = await Places.guessRepo(this.repoFolders(), rels, project);
    if (repo?.hits) this.repos[project] = { folder: repo.folder, name: repo.name };
    return repo;
  }

  async resolveFrames(cx, id) {
    const repo = await this.repoFor(id).catch(() => null);
    const d = this.details[id];
    if (!d || !repo) return;
    this.details[id] = { ...d, repo: { folder: repo.folder, name: repo.name }, found: repo.found ?? {} };
    cx.notify();
  }

  overlay(issue) {
    const p = issue?.shortId && this.pending.get(issue.shortId);
    return p?.size ? Object.assign({ ...issue }, ...p.values()) : issue;
  }

  patchLists(id, fields) {
    for (const [k, list] of Object.entries(this.lists)) {
      if (list.some((x) => x.shortId === id)) this.lists[k] = list.map((x) => (x.shortId === id ? { ...x, ...fields } : x));
    }
  }

  patchIssue(id, fields) {
    const d = this.details[id];
    if (d?.issue) this.details[id] = { ...d, issue: { ...d.issue, ...fields } };
    this.patchLists(id, fields);
  }

  issueById(id) {
    if (!id) return null;
    return this.details[id]?.issue ?? Object.values(this.lists).flat().find((x) => x.shortId === id) ?? null;
  }

  mutate(cx, job) {
    if (!this.connected) { this.say("Connect Sentry first", cx); return; }
    const { id, fields } = job;
    const seq = ++this.saveSeq;
    let before = null;
    if (fields) {
      const base = this.issueById(id) ?? {};
      before = Object.fromEntries(Object.keys(fields).map((k) => [k, base[k] ?? null]));
      if (!this.pending.has(id)) this.pending.set(id, new Map());
      this.pending.get(id).set(seq, fields);
      this.patchIssue(id, fields);
    }
    job.local?.apply();
    this.saveCount++;
    cx.notify();
    const where = job.where ?? { mode: this.mode, stack: [...this.stack] };
    cx.spawn((cx) => (this.saveChain = this.saveChain.then(() => this.runSave(cx, { ...job, where }, seq, before)).catch(() => {})));
  }

  async runSave(cx, job, seq, before) {
    const { id } = job;
    let error = null;
    try { await this.cli(job.tool ?? "update_issue", api.writeArgs(this.org, id, job.args)); }
    catch (e) { error = e; }
    this.saveCount--;
    const p = this.pending.get(id);
    p?.delete(seq);
    if (p && !p.size) this.pending.delete(id);
    if (error) {
      if (before) this.patchIssue(id, before);
      const rest = this.pending.get(id);
      if (rest) this.patchIssue(id, Object.assign({}, ...rest.values()));
      job.local?.undo();
      const message = String(error?.message ?? error);
      const kind = api.errorKind(message);
      this.logError(`save ${id}`, error);
      if (kind === "auth") this.connected = false;
      this.saveErrors = [...this.saveErrors.slice(-9), { id, what: job.what, message, kind, job }];
    } else {
      job.local?.done?.();
      this.say(job.done, cx, "success");
    }
    cx.notify();
    if (!this.pending.has(id) && this.details[id]) await this.loadDetail(cx, id, true);
    if (!this.saveCount && !error) this.load(cx);
  }

  saveBack(err, cx) {
    this.stack = err.job.where?.mode === "detail" && err.job.where.stack?.length ? [...err.job.where.stack] : [err.id];
    if (this.stack[this.stack.length - 1] !== err.id) this.stack.push(err.id);
    this.mode = "detail";
    this.closeMenus();
    if (err.job.restore) { this.dropSaveError(err, cx); err.job.restore(cx); }
    cx.spawn(async (cx) => this.loadDetail(cx, err.id, true));
    cx.notify();
  }

  retrySave(err, cx) { this.dropSaveError(err, cx); this.mutate(cx, err.job); }
  dropSaveError(err, cx) { this.saveErrors = this.saveErrors.filter((x) => x !== err); cx.notify(); }

  setStatus(issue, choice, cx) {
    if (!issue || !choice) return;
    this.mutate(cx, { id: issue.shortId, args: choice.args, fields: choice.fields, what: `${choice.label} on ${issue.shortId}`, done: `${issue.shortId}: ${choice.label.toLowerCase()}` });
  }

  resolve(issue, cx) { this.setStatus(issue, STATUS_CHOICES.find((c) => c.key === "resolved"), cx); }
  ignore(issue, cx) { this.setStatus(issue, STATUS_CHOICES.find((c) => c.key === "escalating"), cx); }

  assign(issue, row, cx) {
    if (!issue || !row) return;
    const assignedTo = row.kind === "none" ? null : row.kind === "me" ? `user:${this.me?.id}` : `team:${row.team.id}`;
    if (row.kind === "me" && !this.me?.id) { this.say("Couldn't find your Sentry user", cx, "error"); return; }
    const name = row.kind === "none" ? null : row.kind === "me" ? this.me.name : row.team.slug;
    this.mutate(cx, { id: issue.shortId, args: { assignedTo }, fields: { assignedTo: name },
      what: `Assign ${issue.shortId}`, done: name ? `${issue.shortId} assigned to ${name}` : `${issue.shortId} unassigned` });
  }

  assignMe(issue, cx) { this.assign(issue, { kind: "me" }, cx); }

  setPriority(issue, priority, cx) {
    if (!issue || !priority) return;
    this.mutate(cx, { id: issue.shortId, args: { priority }, fields: { priority }, what: `Priority of ${issue.shortId}`, done: `${issue.shortId}: priority ${priority}` });
  }

  linkIssue(issue, url, cx) {
    const u = String(url ?? "").trim();
    if (!issue) return;
    if (!/^https:\/\/\S+$/.test(u)) { this.say("Paste the issue's https link (Linear: Copy link)", cx, "error"); return; }
    const d = this.details[issue.shortId];
    const entry = { title: u.replace(/^https:\/\/(?:www\.)?/, ""), url: u, kind: "link", pending: true };
    this.mutate(cx, { id: issue.shortId, tool: "link_issue", args: { externalIssueUrl: u }, what: `Link to ${issue.shortId}`, done: `Linked to ${issue.shortId}`,
      local: {
        apply: () => { if (d) this.details[issue.shortId] = { ...this.details[issue.shortId], external: [...(this.details[issue.shortId].external ?? []), entry] }; },
        undo: () => { const x = this.details[issue.shortId]; if (x) this.details[issue.shortId] = { ...x, external: (x.external ?? []).filter((e) => e !== entry) }; },
      },
      restore: (cx) => this.openPicker("link", cx, u) });
  }

  openNote(id, cx) {
    if (!this.connected) { this.say("Connect Sentry first", cx); return; }
    this.noteFor = id;
    cx.timer.after(0, () => this.note.focus());
    cx.notify();
  }

  closeNote(cx) {
    if (!this.note.value().trim()) this.noteFor = null;
    this.focusMain();
    cx.notify();
  }

  sendNote(cx) {
    const id = this.noteFor, text = this.note.value().trim();
    if (!id) return;
    if (!text) { this.say("The note is empty", cx); return; }
    const entry = { id: `pending-${Date.now()}`, at: new Date().toISOString(), who: this.me?.name ?? "You", what: "commented", note: text, pending: true };
    const add = (on) => { const d = this.details[id]; if (d) this.details[id] = { ...d, activity: on ? [entry, ...(d.activity ?? [])] : (d.activity ?? []).filter((a) => a !== entry) }; };
    this.note.set_value("");
    this.noteFor = null;
    this.focusMain();
    this.mutate(cx, { id, tool: "add_issue_note", args: { text }, what: `Note on ${id}`, done: `Note added to ${id}`,
      local: { apply: () => add(true), undo: () => add(false) },
      restore: (cx) => { this.noteFor = id; this.note.set_value(text); cx.timer.after(0, () => this.note.focus()); } });
  }

  connect(cx) {
    if (this.connecting) return;
    this.connecting = true;
    this.say("Opening Sentry in your browser…", cx);
    cx.spawn(async (cx) => {
      await exec("node", [CLI(), "login"], { timeout: 330000 }).catch(() => null);
      this.connecting = false;
      this.connected = await this.isConnected();
      if (!this.connected) { this.say("Couldn't connect Sentry", cx, "error"); return; }
      this.say("Sentry is connected", cx, "success");
      await this.ensureOrg(cx);
      await this.load(cx);
      await this.loadMeta(cx);
    });
  }

  reload(cx) {
    this.say("Refreshing…", cx);
    cx.spawn(async (cx) => {
      const id = this.shownId();
      await Promise.all([this.load(cx), id ? this.loadDetail(cx, id, true) : null]);
      if (this.status?.level !== "error") this.say("Up to date", cx, "success");
    });
  }

  savePrefs() { save("prefs", { who: this.who, filter: this.filter, period: this.period, sort: this.sort }); }

  setList(change, cx) {
    Object.assign(this, change);
    this.sel = 0;
    this.mode = "list";
    this.closeMenus();
    this.savePrefs();
    cx.notify();
    cx.spawn(async (cx) => this.load(cx));
  }

  submit(cx) {
    const text = this.findInput.value().trim();
    const t = target(text, this.org?.webUrl);
    this.focusMain();
    if (t) { this.findInput.set_value(""); this.openTarget(t, cx); return; }
    this.setList({ query: text }, cx);
  }

  openCurrent(cx) {
    const texts = [this.origin?.branch, this.origin?.cwd?.split("/").pop(), ...(props()?.texts ?? [])];
    const id = shortIdsIn(texts, this.projects)[0] ?? this.found[0];
    if (id) this.openDetail(id, cx);
    else this.say(`No Sentry issue in ${texts.filter(Boolean).join(", ") || "this place"}: here are your issues`, cx);
  }

  openTarget(t, cx) {
    if (!t) return;
    if (t.issueId) { this.openDetail(t.issueId, cx); return; }
    cx.spawn(async (cx) => {
      const d = await this.call(cx, "issue:link", () => api.detail(this.org, t));
      if (!d?.issue) return;
      this.details[d.issue.shortId] = d;
      this.openDetail(d.issue.shortId, cx);
    });
  }

  openDetail(id, cx, push = false) {
    if (!id) return;
    this.stack = push && this.mode === "detail" ? [...this.stack, id] : [id];
    this.mode = "detail";
    this.closeMenus();
    this.focusMain();
    cx.notify();
    cx.spawn(async (cx) => this.loadDetail(cx, id));
  }

  shownId() { return this.mode === "detail" ? this.stack[this.stack.length - 1] ?? null : null; }

  back(cx) {
    if (this.mode === "detail" && this.stack.length > 1) { this.stack = this.stack.slice(0, -1); cx.notify(); return; }
    if (this.mode === "detail") { this.mode = "list"; this.stack = []; this.closeMenus(); this.focusMain(); cx.notify(); return; }
    if (this.query) { this.findInput.set_value(""); this.setList({ query: "" }, cx); return; }
    this.dismiss();
  }

  dismiss() {
    STORE.flush();
    const o = props()?.overlay;
    if (o) closeOverlay(o);
    else if (props()?.side && props()?.pane) run("pane.close", { pane: props().pane });
  }

  async close() { await STORE.flush(); }

  selected() {
    if (this.mode === "detail") return this.issueById(this.shownId());
    return this.rows()[this.sel]?.issue ?? null;
  }

  copy(text, what, cx) {
    if (!text) return;
    cx.write_to_clipboard(text);
    this.say(`Copied ${what}: ${text}`, cx, "success");
  }

  openUrl(url, cx) { if (/^https?:\/\//.test(url ?? "")) cx.open_url(url); }

  openFrame(f, repo, cx) {
    if (!f?.path || !repo) return;
    const space = spaces().find((s) => !s.machine && s.folder && f.path.startsWith(`${s.folder}/`)) ?? spaces().find((s) => s.active);
    run("tab.new", { ...(space ? { space: space.id } : {}), name: `Code · ${f.path.split("/").pop()}`, mod: "code", props: { root: repo.folder, path: f.path, line: f.line ?? 1 } });
  }

  closeMenus() { this.pop = null; this.actionsOpen = false; this.picker = null; this.pick = null; }

  openPop(which, cx) {
    this.pop = this.pop === which ? null : which;
    this.popSel = 0;
    this.actionsOpen = false; this.picker = null;
    if (this.pop === "who") { this.pickInput.set_value(""); cx.timer.after(0, () => this.pickInput.focus()); }
    else this.focusMain();
    cx.notify();
  }

  popChoices() {
    if (this.pop === "who") {
      const q = this.pickInput.value().trim().toLowerCase();
      const teams = this.teams.filter((t) => !q || t.slug.toLowerCase().includes(q)).map((t) => ({ key: `team:${t.slug}`, label: `#${t.slug}` }));
      const base = ["me", "teams", "all"].map((key) => ({ key, label: whoLabel(key) })).filter((r) => !q || r.label.toLowerCase().includes(q));
      return [...base, ...teams];
    }
    if (this.pop === "period") return PERIODS.map((key) => ({ key, label: key }));
    if (this.pop === "sort") return SORTS.map((key) => ({ key, label: SORT_LABEL[key] }));
    return [];
  }

  pickPop(row, cx) {
    if (!row) return;
    const which = this.pop;
    this.pop = null;
    this.focusMain();
    if (which === "who") this.setList({ who: row.key }, cx);
    else if (which === "period") this.setList({ period: row.key }, cx);
    else if (which === "sort") this.setList({ sort: row.key }, cx);
  }

  openPicker(kind, cx, value = "") {
    const id = this.shownId() ?? this.selected()?.shortId;
    if (!id) return;
    if (!this.connected) { this.say("Connect Sentry first", cx); return; }
    this.picker = this.picker?.kind === kind && !value ? null : { kind, id, sel: 0 };
    this.pop = null; this.actionsOpen = false;
    if (this.picker && (kind === "assign" || kind === "link")) { this.pickInput.set_value(value); cx.timer.after(0, () => this.pickInput.focus()); }
    else this.focusMain();
    cx.notify();
  }

  pickerChoices() {
    const p = this.picker;
    if (!p) return [];
    if (p.kind === "status") return STATUS_CHOICES.map((c) => ({ key: c.key, label: c.label, choice: c }));
    if (p.kind === "priority") return PRIORITIES.map((key) => ({ key, label: key[0].toUpperCase() + key.slice(1) }));
    if (p.kind === "assign") {
      const q = this.pickInput.value().trim().toLowerCase();
      const rows = [
        { key: "me", label: `${this.me?.name ?? "Me"} (you)`, row: { kind: "me" } },
        ...this.teams.map((team) => ({ key: `t-${team.id}`, label: `#${team.slug}`, row: { kind: "team", team } })),
        { key: "none", label: "Unassign", row: { kind: "none" } },
      ];
      return rows.filter((r) => !q || r.label.toLowerCase().includes(q));
    }
    return [];
  }

  pickPicker(row, cx) {
    const p = this.picker, issue = p && this.issueById(p.id);
    if (!p || !issue) return;
    if (p.kind === "link") { const url = this.pickInput.value(); this.picker = null; this.focusMain(); this.linkIssue(issue, url, cx); return; }
    if (!row) return;
    this.picker = null;
    this.focusMain();
    if (p.kind === "status") this.setStatus(issue, row.choice, cx);
    else if (p.kind === "priority") this.setPriority(issue, row.key, cx);
    else if (p.kind === "assign") this.assign(issue, row.row, cx);
  }

  pickEnter(cx) {
    if (this.pop) { const list = this.popChoices(); this.pickPop(list[Math.min(this.popSel, list.length - 1)], cx); return; }
    if (this.picker) { const list = this.pickerChoices(); this.pickPicker(list[Math.min(this.picker.sel, list.length - 1)], cx); }
  }

  menuKey(k, cx) {
    const pop = Boolean(this.pop);
    const list = pop ? this.popChoices() : this.pickerChoices();
    const n = list.length;
    const at = pop ? this.popSel : this.picker.sel;
    const set = (v) => { if (pop) this.popSel = v; else this.picker.sel = v; cx.notify(); };
    if (k === "escape") { this.pop = null; this.picker = null; this.focusMain(); cx.notify(); return true; }
    if (k === "down" || k === "ctrl-n" || k === "tab") { if (n) set((at + 1) % n); return true; }
    if (k === "up" || k === "ctrl-p" || k === "shift-tab") { if (n) set((at + n - 1) % n); return true; }
    if (k === "enter") { this.pickEnter(cx); return true; }
    if (!this.typing && /^[1-9]$/.test(k) && Number(k) <= n) {
      if (pop) this.pickPop(list[Number(k) - 1], cx); else this.pickPicker(list[Number(k) - 1], cx);
      return true;
    }
    return this.typing ? false : true;
  }

  async taskFor(issue, cx, ask = false) {
    await this.loadDetail(cx, issue.shortId);
    const d = this.details[issue.shortId] ?? { issue };
    const opts = { taskContext: this.config.taskContext !== false };
    return ask ? askTask(d, opts) : workTask(d, opts);
  }

  async branchPrefix() {
    if (this.config.branchPrefix) return this.config.branchPrefix;
    if (this.prefix !== undefined) return this.prefix;
    const r = await exec("glab", ["api", "user"]).catch(() => null);
    try { this.prefix = JSON.parse(r?.stdout ?? "").username || null; } catch { this.prefix = null; }
    return this.prefix;
  }

  work(issue, cx) {
    if (!issue) return;
    this.closeMenus();
    const pick = this.pick = { issue, sel: 0, list: null };
    cx.notify();
    cx.spawn(async (cx) => {
      await this.loadDetail(cx, issue.shortId);
      const [repo, prefix] = await Promise.all([this.repoFor(issue.shortId).catch(() => null), this.branchPrefix()]);
      if (this.pick !== pick) return;
      pick.list = Places.choices(issue.shortId, repo, issueBranch(issue.shortId, prefix));
      cx.notify();
    });
  }

  startChoice(c, cx) {
    const issue = this.pick?.issue;
    if (!c || !issue) return;
    this.say(`Starting ${this.agentName()} on ${issue.shortId}…`, cx);
    cx.spawn(async (cx) => {
      try {
        const task = c.kind === "go" ? "" : await this.taskFor(issue, cx);
        await Places.start(c, { name: issue.shortId, argv: agentArgv(this.config), task, worktreeMod: this.config.worktreeMod || null });
        this.pick = null;
        this.dismiss();
      } catch (e) {
        this.say(`Couldn't start ${this.agentName()}: ${e?.message ?? e}`, cx, "error");
      }
    });
  }

  startWorktree(issue, cx) {
    if (!issue) return;
    this.closeMenus();
    this.say(`Opening New worktree for ${issue.shortId}…`, cx);
    cx.spawn(async (cx) => {
      await this.loadDetail(cx, issue.shortId);
      const [repo, prefix] = await Promise.all([this.repoFor(issue.shortId).catch(() => null), this.branchPrefix()]);
      if (!repo) { this.say("No git repo: open Sentry from a repo, or set worktreeRepo in config.json", cx, "error"); return; }
      this.pick = { issue };
      this.startChoice({ kind: "worktree", folder: repo.folder, name: repo.name, branch: issueBranch(issue.shortId, prefix) }, cx);
    });
  }

  pickKey(k, cx) {
    const list = this.pick.list ?? [];
    const n = list.length;
    const mv = (d) => { if (n) this.pick.sel = Math.max(0, Math.min(n - 1, this.pick.sel + d)); };
    const m = {
      down: () => mv(1), up: () => mv(-1), "ctrl-n": () => mv(1), "ctrl-p": () => mv(-1), tab: () => mv(1), "shift-tab": () => mv(-1),
      enter: () => this.startChoice(list[this.pick.sel], cx),
      escape: () => { this.pick = null; }, q: () => { this.pick = null; },
    };
    if (/^[1-9]$/.test(k) && Number(k) <= n) m[k] = () => this.startChoice(list[Number(k) - 1], cx);
    if (!m[k]) return false;
    m[k](); cx.notify(); return true;
  }

  askerAlive(id) {
    const term = this.askers[id];
    return Boolean(term) && terminals().some((x) => x.address === term && x.state === "live");
  }

  async showRight(cx, term) {
    const shown = () => panes().some((p) => p.terminal === term);
    for (let n = 0; n < 40 && !shown(); n++) {
      if (n % 4 === 0 && terminals().some((x) => x.address === term && x.state === "live")) run("terminal.keep", { terminal: term, place: "right" });
      await new Promise((r) => cx.timer.after(250, () => r()));
    }
    return shown();
  }

  ask(issue, cx, question = null) {
    if (!issue || Date.now() - (this.askedAt ?? 0) < 800) return;
    this.askedAt = Date.now();
    const id = issue.shortId, agent = this.agentName();
    this.say(`Opening ${agent} on ${id}…`, cx);
    cx.spawn(async (cx) => {
      try {
        let term = this.askers[id];
        if (this.askerAlive(id)) {
          if (question) {
            const r = await hc(["send", term, question]);
            if (r.code !== 0) throw new Error((r.stderr || r.stdout || "").trim() || "hc send failed");
          }
        } else {
          const brief = await this.taskFor(issue, cx, true);
          const text = question ? `${brief}\n\nMy question: ${question}` : brief;
          const repo = this.details[id]?.repo?.folder ?? this.repoFolders()[0] ?? home();
          const name = `ask-${id.toLowerCase()}-${Date.now().toString(36)}`;
          const r = await hc(["run", "--bg", "--json", "--no-parent", "--no-notify", "--name", name, "--cwd", repo, "--", ...askArgv(this.config, ASK_DENY), text]);
          if (r.code !== 0) throw new Error((r.stderr || r.stdout || "").trim());
          term = JSON.parse(r.stdout).address ?? name;
          this.askers[id] = term;
        }
        const shown = await this.showRight(cx, term);
        const pane = panes().find((p) => p.terminal === term)?.pane;
        if (pane && !question) run("pane.focus", { pane });
        this.say(shown ? (question ? `Asked ${agent} about ${id}: the answer comes in the pane on the right` : `${agent} knows ${id}: ask it in the pane on the right`)
          : `${agent} on ${id} is still starting in the background`, cx, "success");
      } catch (e) {
        this.askedAt = 0;
        this.say(`Couldn't start ${agent}: ${e?.message ?? e}`, cx, "error");
      }
    });
  }

  askFromNote(cx) {
    const id = this.noteFor, question = this.note.value().trim();
    const issue = this.issueById(id);
    if (!issue) return;
    if (question) { this.note.set_value(""); this.noteFor = null; this.focusMain(); }
    this.ask(issue, cx, question || null);
  }

  agentTab(id) {
    const up = String(id ?? "").toUpperCase();
    for (const s of spaces()) for (const tab of s.tabs) if (up && tab.name.toUpperCase().includes(up) && tab.name !== "Sentry") return { space: s, tab };
    return null;
  }

  move(d, cx) {
    const n = this.rows().length;
    if (!n) return;
    this.sel = Math.max(0, Math.min(n - 1, this.sel + d));
    this.listScroll.scroll_to_item(this.sel);
    cx.notify();
  }

  onKey(e, cx) {
    const k = e.keystroke.replace(/(^|-)fn-/, "$1");
    if (k === "cmd-r" || k === "ctrl-r") { this.reload(cx); cx.stop_propagation(); return; }
    if (k === "ctrl-/" || (this.shortcuts && k === "escape")) { this.shortcuts = !this.shortcuts; cx.notify(); cx.stop_propagation(); return; }
    if (this.handle.is_focused()) { this.typing = false; this.composing = false; }
    const issue = this.selected();
    if (this.composing) {
      if (k === "cmd-enter" || k === "ctrl-enter") { this.sendNote(cx); cx.stop_propagation(); }
      else if (k === "alt-enter") { this.askFromNote(cx); cx.stop_propagation(); }
      else if (k === "escape") { this.closeNote(cx); cx.stop_propagation(); }
      return;
    }
    if (this.pop || this.picker) { if (this.menuKey(k, cx)) cx.stop_propagation(); return; }
    if (this.typing) {
      if (k === "escape" || k === "down") { this.focusMain(); cx.notify(); cx.stop_propagation(); }
      return;
    }
    if (this.pick) { if (this.pickKey(k, cx)) cx.stop_propagation(); return; }
    if (this.actionsOpen && k === "escape") { this.actionsOpen = false; cx.notify(); cx.stop_propagation(); return; }
    const common = {
      escape: () => this.back(cx), q: () => this.dismiss(), r: () => this.reload(cx),
      o: () => this.openUrl(issue?.url, cx), y: () => this.copy(issue?.url, "link", cx), i: () => this.copy(issue?.shortId, "id", cx),
      c: () => this.work(issue, cx), k: () => this.ask(issue, cx), w: () => this.startWorktree(issue, cx),
      a: () => this.assignMe(issue, cx), "shift-a": () => this.openPicker("assign", cx), s: () => this.openPicker("status", cx),
      "shift-r": () => this.resolve(issue, cx), "shift-i": () => this.ignore(issue, cx),
    };
    const m = this.mode === "detail" ? {
      ...common, backspace: () => this.back(cx),
      p: () => this.openPicker("priority", cx), m: () => this.openNote(this.shownId(), cx), "shift-l": () => this.openPicker("link", cx),
      g: () => { const l = this.agentTab(this.shownId()); if (l) { run("space.select", { id: l.space.id }); run("tab.select", { id: l.tab.id }); } else this.say("No tab for this issue", cx); },
    } : {
      ...common,
      down: () => this.move(1, cx), up: () => this.move(-1, cx), "ctrl-n": () => this.move(1, cx), "ctrl-p": () => this.move(-1, cx),
      pagedown: () => this.move(10, cx), pageup: () => this.move(-10, cx),
      enter: () => issue && this.openDetail(issue.shortId, cx),
      "/": () => this.findInput.focus(), "cmd-f": () => this.findInput.focus(), "ctrl-f": () => this.findInput.focus(),
      ...Object.fromEntries(FILTERS.map((f, n) => [String(n + 1), () => this.setList({ filter: f }, cx)])),
      tab: () => this.setList({ filter: FILTERS[(FILTERS.indexOf(this.filter) + 1) % FILTERS.length] }, cx),
      "shift-tab": () => this.setList({ filter: FILTERS[(FILTERS.indexOf(this.filter) + FILTERS.length - 1) % FILTERS.length] }, cx),
      p: () => this.openPop("who", cx), t: () => this.openPop("period", cx), f: () => this.openPop("sort", cx),
    };
    if (!m[k]) return;
    m[k]();
    cx.stop_propagation();
  }

  render() {
    const t = theme();
    const root = v_flex().id("sentry-root").relative().size_full().min_h(0).bg(t.popover).text_size(13).text_color(t.foreground)
      .track_focus(this.handle).on_key_down((e, cx) => this.onKey(e, cx))
      .on_size_change((size, cx) => { if (Math.abs(size.width - this.width) > 1) { this.width = size.width; cx.notify(); } });
    const top = root.child(this.header(t)).when(this.saveErrors.length > 0, (el) => el.child(this.saveErrorBar(t)));
    if (this.connected === false) return top.child(this.connectView(t)).child(this.footer(t));
    const body = this.pick ? this.pickView(t) : this.mode === "detail" ? this.detailView(t, this.shownId()) : this.listView(t);
    return top.when(this.mode === "list" && !this.pick, (el) => el.child(this.listBar(t))).child(body).child(this.footer(t))
      .when(Boolean(this.pop), (el) => el.child(this.popView(t)))
      .when(this.shortcuts, (el) => el.child(this.shortcutsView(t)));
  }

  button(t, id, label, action, { primary = false, enabled = true } = {}) {
    return h_flex().id(id).h(26).px(10).flex_none().items_center().rounded(6).text_size(12).border_1()
      .bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground).border_color(primary ? t.solid : t.border)
      .when(!enabled, (el) => el.opacity(0.5))
      .when(enabled, (el) => el.cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => action(cx)))
      .on_mouse_down("left", stop)
      .child(typeof label === "string" ? kbd(label) : label);
  }

  iconButton(t, id, label, action) {
    return div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
      .on_mouse_down("left", stop).on_click((_e, cx) => action(cx)).child(label);
  }

  chip(t, text, color) {
    return h_flex().flex_none().h(20).px(8).items_center().rounded(10).border_1().border_color(color ?? t.border).text_size(11).text_color(color ?? t.muted).child(text);
  }

  menuRow(t, id, on, action) {
    return h_flex().id(id).h(30).px(10).gap(9).items_center().rounded(6).flex_none().text_size(12.5).cursor_pointer()
      .when(on, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover)).on_mouse_down("left", stop)
      .on_click((_e, cx) => action(cx));
  }

  header(t) {
    const busy = this.loading.size > 0;
    const crumb = (id, label, go) => div().id(id).text_size(13).flex_none()
      .when(Boolean(go), (el) => el.text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground)).on_mouse_down("left", stop).on_click((_e, cx) => go(cx)))
      .child(label);
    const sep = () => div().flex_none().text_size(13).text_color(t.dim).child("›");
    const id = this.shownId();
    const crumbs = h_flex().flex_1().min_w(0).gap(8).items_center()
      .child(div().text_size(14).font_semibold().flex_none().child("Sentry"))
      .when(Boolean(this.org), (el) => el.child(div().text_size(11.5).text_color(t.dim).flex_none().child(this.org.slug)))
      .when(this.mode === "detail", (el) => el.child(sep()).child(crumb("h-list", FILTER_LABEL[this.filter], (cx) => { this.stack = []; this.back(cx); })))
      .when(this.mode === "detail", (el) => el.children(this.stack.flatMap((x, n) => {
        const last = n === this.stack.length - 1;
        const issue = this.issueById(x);
        return [sep(), last
          ? div().min_w(0).truncate().text_size(13).child(issue?.title ? `${x}  ${issue.title}` : x)
          : crumb(`h-st-${n}`, x, (cx) => { this.stack = this.stack.slice(0, n + 1); cx.notify(); })];
      })));
    return h_flex().h(42).flex_none().px(14).gap(10).items_center().border_b(1).border_color(t.border)
      .child(crumbs)
      .when(this.saveCount > 0, (el) => el.child(h_flex().id("saving").flex_none().h(22).px(8).gap(6).items_center().rounded(11)
        .bg(t.selected).text_size(11.5).child(svg(`${ICON}/spinner.svg`).size(12).text_color(t.accent).spin(900))
        .child(this.saveCount > 1 ? `Saving ${this.saveCount}…` : "Saving…")))
      .when(busy && !this.saveCount, (el) => el.child(svg(`${ICON}/spinner.svg`).size(13).text_color(t.dim).spin(900)))
      .when(Boolean(id), (el) => el.child(this.iconButton(t, "h-back", "←", (cx) => this.back(cx))))
      .child(this.iconButton(t, "h-refresh", "↻", (cx) => this.reload(cx)))
      .when(Boolean(props()?.overlay) || Boolean(props()?.side), (el) => el.child(this.iconButton(t, "h-close", svg(`${ICON}/close.svg`).size(13), () => this.dismiss())));
  }

  saveErrorBar(t) {
    const err = this.saveErrors[this.saveErrors.length - 1], more = this.saveErrors.length - 1;
    const small = (el) => el.h(22).px(8).text_size(11.5);
    return h_flex().id("save-error").flex_none().px(14).py(7).gap(8).items_center().border_b(1).border_color(URGENT).bg(`${URGENT}1f`)
      .child(v_flex().flex_1().min_w(0)
        .child(h_flex().gap(8).items_center().min_w(0)
          .child(div().min_w(0).truncate().text_size(12.5).font_semibold().text_color(URGENT).child(`Not saved: ${err.what}`))
          .when(more > 0, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(`and ${more} more`))))
        .child(div().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(ERR[err.kind] ? `${ERR[err.kind]} · ${err.message}` : err.message)))
      .when(err.kind === "auth", (el) => el.child(small(this.button(t, "se-connect", this.connecting ? "Connecting…" : "Connect Sentry", (cx) => this.connect(cx), { primary: true }))))
      .child(small(this.button(t, "se-back", `Go back to ${err.id}`, (cx) => this.saveBack(err, cx), { primary: true })))
      .when(err.kind !== "auth", (el) => el.child(small(this.button(t, "se-retry", "Retry", (cx) => this.retrySave(err, cx)))))
      .child(small(this.button(t, "se-copy", "Copy error", (cx) => { cx.write_to_clipboard(this.errorReport()); this.say("Copied the error log", cx, "success"); })))
      .child(this.iconButton(t, "se-close", svg(`${ICON}/close.svg`).size(12), (cx) => this.dropSaveError(err, cx)));
  }

  connectView(t) {
    return v_flex().flex_1().items_center().justify_center().gap(12)
      .child(div().text_size(13).text_color(t.muted).child("Connect your Sentry account once: it signs in through Sentry's own login."))
      .child(this.button(t, "c-connect", this.connecting ? "Waiting for the browser…" : "Connect Sentry", (cx) => this.connect(cx), { primary: true, enabled: !this.connecting }));
  }

  dropButton(t, id, label, which) {
    const open = this.pop === which;
    return h_flex().id(id).h(28).px(10).gap(6).flex_none().items_center().rounded(7).border_1().text_size(12).cursor_pointer()
      .border_color(open ? t.accent : t.border).bg(open ? t.selected : t.background).hover((s) => s.bg(t.hover))
      .on_mouse_down("left", stop).on_click((_e, cx) => this.openPop(which, cx))
      .child(label).child(svg(`${ICON}/chevron-down.svg`).size(11).text_color(t.dim));
  }

  listBar(t) {
    const segments = h_flex().flex_none().p(2).gap(2).rounded(8).border_1().border_color(t.border)
      .children(FILTERS.map((f, n) => {
        const on = this.filter === f;
        const size = this.lists[`${this.who}|${f}|${this.period}|${this.sort}|${this.query}`]?.length;
        return h_flex().id(`f-${f}`).h(24).px(9).gap(6).items_center().rounded(6).text_size(12).cursor_pointer()
          .bg(on ? t.selected : t.popover).text_color(on ? t.foreground : t.muted).hover((s) => s.bg(on ? t.selected : t.hover))
          .on_mouse_down("left", stop).on_click((_e, cx) => this.setList({ filter: f }, cx))
          .child(`${n + 1}  ${FILTER_LABEL[f]}`)
          .when(size !== undefined, (el) => el.child(div().text_size(10.5).text_color(t.dim).child(size >= 50 ? "50+" : String(size))));
      }));
    return h_flex().px(12).py(8).gap(8).flex_none().items_center().border_b(1).border_color(t.border)
      .child(this.dropButton(t, "b-who", h_flex().gap(6).items_center().child(svg(`${ICON}/person.svg`).size(12).text_color(t.dim)).child(whoLabel(this.who)), "who"))
      .child(segments)
      .child(h_flex().flex_1().min_w(120).h(28).px(10).gap(8).items_center().rounded(7).border_1().border_color(this.typing ? t.accent : t.border).bg(t.background)
        .child(svg(`${ICON}/search.svg`).size(12).text_color(t.dim))
        .child(Input.new(this.findInput).flex_1().h_full().text_size(12.5)))
      .when(Boolean(this.query), (el) => el.child(this.chip(t, `“${this.query}”  ×`, t.accent).id("b-query").cursor_pointer()
        .on_mouse_down("left", stop).on_click((_e, cx) => { this.findInput.set_value(""); this.setList({ query: "" }, cx); })))
      .child(this.dropButton(t, "b-period", this.period, "period"))
      .child(this.dropButton(t, "b-sort", SORT_LABEL[this.sort], "sort"));
  }

  popView(t) {
    const list = this.popChoices();
    const sel = Math.min(this.popSel, Math.max(0, list.length - 1));
    const current = this.pop === "who" ? this.who : this.pop === "period" ? this.period : this.sort;
    const panel = v_flex().w(this.pop === "who" ? 300 : 200).max_h(420).p(6).gap(1).rounded(10).border_1().border_color(t.border).bg(t.popover).shadow_lg()
      .when(this.pop === "who", (el) => el.child(h_flex().h(30).px(8).mb(2).gap(6).items_center().rounded(6).border_1().border_color(t.accent).bg(t.background)
        .child(svg(`${ICON}/search.svg`).size(12).text_color(t.dim)).child(Input.new(this.pickInput).flex_1().h_full().text_size(12.5))))
      .child(v_flex().id("pop-list").min_h(0).overflow_y_scrollbar().children(list.map((r, n) => this.menuRow(t, `pop-${r.key}`, n === sel, (cx) => this.pickPop(r, cx))
        .child(div().w(14).flex_none().text_size(11).text_color(t.dim).child(n < 9 ? String(n + 1) : ""))
        .child(div().flex_1().min_w(0).truncate().child(r.label))
        .when(r.key === current, (el) => el.child(div().text_size(11).text_color(t.accent).child("✓"))))));
    const at = div().id("pop-panel").absolute().top(92).on_mouse_down("left", stop).on_scroll_wheel((_e, cx) => cx.stop_propagation());
    return div().absolute().inset_0()
      .child(div().id("pop-back").absolute().inset_0().on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.pop = null; this.focusMain(); cx.notify(); }))
      .child((this.pop === "who" ? at.left(12) : at.right(12)).child(panel));
  }

  listView(t) {
    const rows = this.rows();
    const key = this.listKey();
    if (!rows.length) {
      const text = this.loading.has(`list:${key}`) || this.loading.has("org") ? "Loading…"
        : !this.org ? "No Sentry organization yet" : `No ${FILTER_LABEL[this.filter].toLowerCase()} issue for ${whoLabel(this.who)} in ${this.period}`;
      return v_flex().flex_1().items_center().justify_center().text_color(t.dim).child(text);
    }
    const firstList = rows.findIndex((r) => !r.found);
    return v_flex().id("s-list").flex_1().min_h(0).py(4).overflow_y_scrollbar().track_scroll(this.listScroll)
      .children(rows.map((r, n) => {
        const row = this.row(t, r.issue, n, n === this.sel);
        if (n === 0 && r.found) return v_flex().child(this.section(t, "In the terminal")).child(row);
        if (n === firstList && firstList > 0) return v_flex().child(this.section(t, FILTER_LABEL[this.filter])).child(row);
        return row;
      }));
  }

  section(t, text) {
    return div().px(16).pt(8).pb(4).text_size(11).font_semibold().text_color(t.dim).child(text);
  }

  row(t, x, n, on) {
    const sub = SUB[x.substatus];
    const done = x.status === "resolved" || x.status === "ignored";
    const tab = this.agentTab(x.shortId);
    return h_flex().id(`s-row-${n}`).mx(6).px(10).h(40).gap(10).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.selected)).hover((s) => s.bg(on ? t.selected : t.hover))
      .when(done, (el) => el.opacity(0.55))
      .on_mouse_down("left", stop)
      .on_click((e, cx) => {
        this.focusMain();
        if (on || e.click_count === 2) this.openDetail(x.shortId, cx);
        else { this.sel = n; cx.notify(); }
      })
      .child(div().size(8).flex_none().rounded(4).bg(LEVEL[x.level] ?? (x.category === "error" ? LEVEL.error : t.dim)))
      .child(div().w(190).flex_none().truncate().text_size(11.5).text_color(t.dim).child(x.shortId))
      .child(v_flex().flex_1().min_w(0)
        .child(div().w_full().truncate().text_size(12.5).child(x.title ?? ""))
        .child(div().w_full().truncate().text_size(11).text_color(t.dim).child(x.culprit ?? x.project ?? "")))
      .when(Boolean(tab), (el) => el.child(this.chip(t, tab.tab.working_since ? "agent working" : "agent", t.accent)))
      .when(done, (el) => el.child(this.chip(t, statusText(x))))
      .when(!done && Boolean(sub), (el) => el.child(this.chip(t, x.substatus, sub)))
      .child(div().w(56).flex_none().text_size(11).text_color(t.muted).child(`${count(x.occurrences)} ev`))
      .child(div().w(48).flex_none().text_size(11).text_color(t.muted).child(x.users ? `${count(x.users)} us` : ""))
      .child(div().w(36).flex_none().text_size(11).text_color(t.dim).child(ago(x.lastSeen)))
      .child(div().w(120).flex_none().truncate().text_size(11).text_color(x.assignedTo && x.assignedTo === this.me?.name ? t.accent : t.dim).child(x.assignedTo ?? ""));
  }

  detailView(t, id) {
    const d = this.details[id];
    const issue = this.issueById(id);
    if (!issue) {
      return v_flex().flex_1().items_center().justify_center().text_color(t.dim)
        .child(this.loading.has(`issue:${id}`) ? `Loading ${id}…` : `${id}: not found in Sentry`);
    }
    const wide = this.width >= NARROW;
    const main = v_flex().id(`d-main-${id}`).flex_1().min_w(0).min_h(0).overflow_y_scrollbar().px(20).py(14).gap(18)
      .when(!wide, (el) => el.child(this.sidebar(t, issue, d, true)))
      .child(this.titleBlock(t, issue, d))
      .when(!d?.exceptions, (el) => el.child(div().text_size(12).text_color(t.dim).child("Loading the latest event…")))
      .children((d?.exceptions ?? []).map((e, n) => this.exceptionView(t, id, e, n, d)))
      .when((d?.crumbs ?? []).length > 0, (el) => el.child(this.crumbsView(t, id, d.crumbs)))
      .when((d?.spread ?? []).length > 0 || (d?.tags ?? []).length > 0, (el) => el.child(this.tagsView(t, d)))
      .when((d?.related ?? []).length > 0, (el) => el.child(this.relatedView(t, d.related)))
      .child(this.activityView(t, id, d));
    return v_flex().flex_1().min_h(0)
      .child(h_flex().flex_1().min_h(0).items_start()
        .child(v_flex().flex_1().min_w(0).h_full().child(main).child(this.noteBar(t, id)))
        .when(wide, (el) => el.child(v_flex().id(`d-side-${id}`).w(SIDEBAR_W).flex_none().h_full().min_h(0).overflow_y_scrollbar().p(16).border_l(1).border_color(t.border)
          .child(this.sidebar(t, issue, d, false)))));
  }

  titleBlock(t, issue, d) {
    const e = d?.exceptions?.[0];
    return v_flex().gap(6)
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(12).text_color(t.dim).child(issue.shortId))
        .when(Boolean(issue.status), (el) => el.child(this.chip(t, statusText(issue), SUB[issue.substatus] ?? (issue.status === "resolved" ? t.done : null))))
        .when(e?.handled === false, (el) => el.child(this.chip(t, "unhandled", URGENT))))
      .child(div().text_size(17).font_semibold().child(issue.title))
      .when(Boolean(issue.culprit), (el) => el.child(div().text_size(12).text_color(t.muted).child(issue.culprit)))
      .child(div().text_size(11.5).text_color(t.dim).child([
        `${count(issue.occurrences)} events`, `${count(issue.users)} users`,
        issue.firstSeen && `first ${ago(issue.firstSeen)} ago`, issue.lastSeen && `last ${ago(issue.lastSeen)} ago`,
        d?.event?.at && `latest event ${ago(d.event.at)} ago`,
      ].filter(Boolean).join(" · ")));
  }

  exceptionView(t, id, e, n, d) {
    const frames = inRepo(e.frames, d?.found ?? {});
    const key = `${id}:${n}`;
    const open = this.openGroups[key] ?? new Set();
    const toggle = (at, cx) => { const s = new Set(open); s.has(at) ? s.delete(at) : s.add(at); this.openGroups[key] = s; cx.notify(); };
    const frameRow = (f, lib) => {
      const canOpen = Boolean(f.path && d?.repo);
      return v_flex().id(`fr-${key}-${f.n}`).px(10).py(5).gap(2).rounded(6).border_1().border_color(lib ? t.border : `${t.accent}55`)
        .bg(lib ? t.popover : t.background)
        .when(canOpen, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click((_e, cx) => this.openFrame(f, d.repo, cx)))
        .child(h_flex().gap(6).items_center().min_w(0)
          .child(div().min_w(0).truncate().text_size(12).text_color(lib ? t.muted : t.foreground).child(f.path ? tilde(f.path).replace(`${tilde(d.repo.folder)}/`, "") : (f.rel ?? f.file)))
          .child(div().flex_none().text_size(11.5).text_color(t.dim).child(`:${f.line ?? "?"}`))
          .when(Boolean(f.fn), (el) => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(`in ${f.fn}`)))
          .when(canOpen, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.accent).child("open ↗"))))
        .when(Boolean(f.code), (el) => el.child(div().min_w(0).truncate().text_size(11.5).font_family(MONO).text_color(lib ? t.dim : t.foreground).child(f.code)));
    };
    const groups = frameGroups(frames, open);
    return v_flex().gap(6)
      .child(h_flex().gap(8).items_center().min_w(0)
        .child(div().flex_none().text_size(13).font_semibold().text_color(URGENT).child(e.type))
        .child(div().min_w(0).truncate().text_size(12.5).child(e.value)))
      .when(!frames.length, (el) => el.child(div().text_size(12).text_color(t.dim).child("No stack trace in the latest event")))
      .when(frames.length > 0, (el) => el.child(div().text_size(11).text_color(t.dim).child(d?.repo ? `Newest first · files found in ${tilde(d.repo.folder)}` : "Newest first")))
      .children(groups.map((g) => g.kind === "app" ? frameRow(g.frame, g.library)
        : h_flex().id(`fg-${key}-${g.at}`).px(10).h(26).gap(6).items_center().rounded(6).text_size(11.5).text_color(t.dim).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_mouse_down("left", stop).on_click((_e, cx) => toggle(g.at, cx))
          .child(svg(`${ICON}/chevron-right.svg`).size(11)).child(`${g.frames.length} library frames`)))
      .when(open.size > 0, (el) => el.child(div().id(`fg-close-${key}`).px(10).text_size(11).text_color(t.dim).cursor_pointer().hover((s) => s.text_color(t.foreground))
        .on_mouse_down("left", stop).on_click((_e, cx) => { this.openGroups[key] = new Set(); cx.notify(); }).child("Fold the library frames")));
  }

  title(t, text, extra = null) {
    return h_flex().gap(8).items_center().child(div().text_size(11.5).font_semibold().text_color(t.dim).child(text)).when(Boolean(extra), (el) => el.child(extra));
  }

  crumbsView(t, id, crumbs) {
    const all = Boolean(this.crumbsAll[id]);
    const shown = all ? crumbs : crumbs.slice(-8);
    const color = { error: URGENT, fatal: URGENT, warning: "#f5a524" };
    return v_flex().gap(4)
      .child(this.title(t, `Breadcrumbs ${crumbs.length}`, crumbs.length > 8 ? div().id("cr-all").text_size(11).text_color(t.accent).cursor_pointer()
        .on_mouse_down("left", stop).on_click((_e, cx) => { this.crumbsAll[id] = !all; cx.notify(); }).child(all ? "Show the last 8" : "Show all") : null))
      .children(shown.map((c, n) => h_flex().id(`cr-${n}`).gap(8).items_start().min_w(0).text_size(11.5)
        .child(div().w(62).flex_none().text_color(t.dim).child(c.at ? c.at.slice(11, 19) : ""))
        .child(div().w(150).flex_none().truncate().text_color(color[c.level] ?? t.muted).child(c.category))
        .child(div().flex_1().min_w(0).truncate().child(c.text))));
  }

  tagsView(t, d) {
    const spread = (d.spread ?? []).filter((s) => s.values.length);
    const tags = (d.tags ?? []).slice(0, 24);
    return v_flex().gap(8)
      .child(this.title(t, "Tags"))
      .children(spread.map((s) => {
        const total = s.values.reduce((a, v) => a + v.count, 0) || 1;
        return h_flex().gap(8).items_center().flex_wrap().text_size(11.5)
          .child(div().w(90).flex_none().text_color(t.dim).child(s.key))
          .children(s.values.slice(0, 5).map((v) => this.chip(t, `${v.value.length > 24 ? `${v.value.slice(0, 24)}…` : v.value}  ${Math.round((v.count / total) * 100)}%`)));
      }))
      .when(tags.length > 0, (el) => el.child(h_flex().gap(6).flex_wrap()
        .children(tags.map((x) => this.chip(t, `${x.key}: ${x.value.length > 40 ? `${x.value.slice(0, 40)}…` : x.value}`)))));
  }

  relatedView(t, related) {
    return v_flex().gap(4)
      .child(this.title(t, "Related issues"))
      .children(related.map((r) => h_flex().id(`rel-${r.shortId}`).h(28).px(8).gap(8).items_center().rounded(6).cursor_pointer()
        .hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click((_e, cx) => this.openDetail(r.shortId, cx, true))
        .child(div().w(190).flex_none().truncate().text_size(11.5).text_color(t.dim).child(r.shortId))
        .child(div().flex_1().min_w(0).truncate().text_size(12).child(r.title))
        .child(this.chip(t, [r.status, ...r.relations.map((x) => x.replace(/_/g, " "))].filter(Boolean).join(" · ")))));
  }

  activityView(t, id, d) {
    const list = d?.activity ?? [];
    return v_flex().gap(6)
      .child(this.title(t, `Activity ${list.length}`))
      .when(!list.length, (el) => el.child(div().text_size(12).text_color(t.dim).child(d?.exceptions ? "Nothing yet" : "Loading…")))
      .children(list.map((a, n) => a.note
        ? v_flex().id(`ac-${n}`).p(10).gap(4).rounded(8).border_1().border_color(a.pending ? t.accent : t.border).bg(t.background)
          .child(h_flex().gap(8).text_size(11.5).child(div().font_semibold().child(a.who ?? "Someone")).child(div().text_color(t.dim).child(a.pending ? "saving…" : `${ago(a.at)} ago`)))
          .child(TextView.markdown(`ac-md-${id}-${a.id}`, a.note).selectable().on_link_click((url, cx) => this.openUrl(url, cx)))
        : h_flex().id(`ac-${n}`).gap(8).items_center().text_size(11.5).min_w(0)
          .child(div().size(6).flex_none().rounded(3).bg(t.border))
          .child(div().flex_none().text_color(t.foreground).child(a.who ?? "Sentry"))
          .child(div().min_w(0).truncate().text_color(t.muted).child(a.what))
          .child(div().flex_none().text_color(t.dim).child(a.at ? `${ago(a.at)} ago` : ""))));
  }

  noteBar(t, id) {
    const bar = h_flex().flex_none().px(16).py(10).border_t(1).border_color(t.border).bg(t.popover);
    if (this.noteFor !== id) {
      return bar.child(h_flex().id(`n-new-${id}`).flex_1().h(34).px(12).items_center().rounded(8).border_1().border_color(t.border)
        .text_size(12).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.muted))
        .on_mouse_down("left", stop).on_click((_e, cx) => this.openNote(id, cx))
        .child(div().flex_1().child("Add a note to the issue's activity…")).child(div().text_size(11).child("m")));
    }
    const empty = !this.note.value().trim();
    return v_flex().flex_none().gap(8).px(16).py(10).border_t(1).border_color(t.border).bg(t.popover)
      .child(div().text_size(11.5).font_semibold().text_color(t.muted).child("New note, seen by the whole team"))
      .child(div().id(`n-draft-${id}`).w_full().min_w(0).rounded(8).border_1().border_color(this.composing ? t.accent : t.border).bg(t.background)
        .on_mouse_down("left", stop).child(Textarea.new(this.note).w_full()))
      .child(h_flex().gap(8).items_center().justify_end()
        .child(div().flex_1().text_size(11).text_color(t.dim).child(kbd(`⌘↵ add · ⌥↵ ask ${this.agentName()} instead · Esc`)))
        .child(this.button(t, "n-cancel", "Cancel", (cx) => { this.note.set_value(""); this.noteFor = null; this.closeNote(cx); }))
        .child(this.button(t, "n-ask", `Ask ${this.agentName()}`, (cx) => this.askFromNote(cx)))
        .child(this.button(t, "n-send", "Add note", (cx) => this.sendNote(cx), { primary: true, enabled: !empty })));
  }

  pickerView(t) {
    const p = this.picker, list = this.pickerChoices(), sel = Math.min(p.sel, Math.max(0, list.length - 1));
    const issue = this.issueById(p.id);
    const typed = p.kind === "assign" || p.kind === "link";
    const current = p.kind === "status" ? STATUS_CHOICES.find((c) => c.fields.status === issue?.status && c.fields.substatus === issue?.substatus)?.key
      : p.kind === "priority" ? issue?.priority : null;
    return v_flex().gap(1).p(6).w_full().rounded(8).border_1().border_color(t.border).bg(t.surface ?? t.popover)
      .when(typed, (el) => el.child(h_flex().h(30).px(8).mb(2).gap(6).items_center().rounded(6).border_1().border_color(t.accent).bg(t.background)
        .child(svg(`${ICON}/search.svg`).size(12).text_color(t.dim)).child(Input.new(this.pickInput).flex_1().h_full().text_size(12.5))))
      .children(list.map((r, n) => this.menuRow(t, `pk-${p.kind}-${r.key}`, n === sel, (cx) => this.pickPicker(r, cx))
        .child(div().w(14).flex_none().text_size(11).text_color(t.dim).child(!typed && n < 9 ? String(n + 1) : ""))
        .child(div().flex_1().min_w(0).truncate().child(r.label))
        .when(r.key === current, (el) => el.child(div().text_size(11).text_color(t.accent).child("✓")))))
      .when(p.kind === "link", (el) => el.child(div().px(8).py(2).text_size(11).text_color(t.dim).child("Paste the Linear issue's link (Copy link), then Enter")))
      .when(p.kind !== "link", (el) => el.child(div().px(8).pt(4).text_size(11).text_color(t.dim).child(typed ? "Type to filter · ↑↓ · Enter · Esc" : "1–9 or ↑↓ Enter · Esc")));
  }

  sidebar(t, issue, d, inline) {
    const id = issue.shortId;
    const prop = (key, label, value, action) => h_flex().id(`sp-${key}`).h(28).px(6).gap(8).items_center().rounded(6)
      .when(Boolean(action), (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click((_e, cx) => action(cx)))
      .child(div().w(80).flex_none().text_size(11.5).text_color(t.dim).child(label))
      .child(div().flex_1().min_w(0).truncate().text_size(12).child(value));
    const picking = (kind) => this.picker?.kind === kind && this.picker.id === id;
    const tag = (k) => (d?.tags ?? []).find((x) => x.key === k)?.value ?? null;
    const link = this.agentTab(id);
    const btn = (bid, label, action, opts) => this.button(t, bid, label, action, opts).h(28);
    const item = (key, label, hint, action) => this.menuRow(t, `act-${key}`, false, (cx) => { this.actionsOpen = false; action(cx); })
      .child(div().flex_1().child(label)).child(div().text_size(11).text_color(t.dim).child(kbd(hint)));
    const facts = [
      prop("status", "Status", statusText(issue) || "?", (cx) => this.openPicker("status", cx)),
      picking("status") && this.pickerView(t),
      prop("assignee", "Assignee", issue.assignedTo ?? "Unassigned", (cx) => this.openPicker("assign", cx)),
      picking("assign") && this.pickerView(t),
      prop("priority", "Priority", issue.priority ?? "Automatic", (cx) => this.openPicker("priority", cx)),
      picking("priority") && this.pickerView(t),
      issue.project && prop("project", "Project", issue.project),
      (issue.platform ?? d?.event?.platform) && prop("platform", "Platform", issue.platform ?? d.event.platform),
      tag("environment") && prop("env", "Environment", tag("environment")),
      tag("release") && prop("release", "Release", tag("release")),
      prop("events", "Events", `${count(issue.occurrences)} · ${count(issue.users)} users`),
      issue.firstSeen && prop("first", "First seen", `${ago(issue.firstSeen)} ago`),
      issue.lastSeen && prop("last", "Last seen", `${ago(issue.lastSeen)} ago`),
    ].filter(Boolean);
    const actions = v_flex().gap(8)
      .child(h_flex().gap(6).items_center().flex_wrap()
        .child(btn("d-open", "Open in Sentry", (cx) => this.openUrl(issue.url, cx)))
        .child(btn("d-actions", "Actions  ▾", (cx) => { this.actionsOpen = !this.actionsOpen; this.picker = null; cx.notify(); })))
      .when(this.actionsOpen, (el) => el.child(v_flex().id("d-actions-menu").p(4).rounded(8).border_1().border_color(t.border).bg(t.popover).shadow_lg()
        .child(item("worktree", `Start a new worktree with ${this.agentName()}`, "w", (cx) => this.startWorktree(issue, cx)))
        .child(item("work", `Work with ${this.agentName()}…`, "c", (cx) => this.work(issue, cx)))
        .child(item("ask", `Ask ${this.agentName()}`, "k", (cx) => this.ask(issue, cx)))
        .child(item("resolve", "Resolve", "⇧R", (cx) => this.resolve(issue, cx)))
        .child(item("next", "Resolve in the next release", "", (cx) => this.setStatus(issue, STATUS_CHOICES.find((c) => c.key === "next"), cx)))
        .child(item("ignore", "Ignore until it escalates", "⇧I", (cx) => this.ignore(issue, cx)))
        .child(item("assign-me", "Assign to me", "a", (cx) => this.assignMe(issue, cx)))
        .child(item("link", "Link a Linear issue…", "⇧L", (cx) => this.openPicker("link", cx)))
        .child(item("copy-link", "Copy link", "y", (cx) => this.copy(issue.url, "link", cx)))
        .child(item("copy-id", "Copy id", "i", (cx) => this.copy(id, "id", cx)))))
      .when(Boolean(link), (el) => el.child(h_flex().id("d-agent").h(34).px(10).gap(8).items_center().rounded(8).border_1().border_color(t.accent).bg(t.raised).cursor_pointer()
        .hover((s) => s.opacity(0.85)).on_mouse_down("left", stop).on_click(() => { run("space.select", { id: link.space.id }); run("tab.select", { id: link.tab.id }); })
        .child(div().size(8).flex_none().rounded(4).bg(link.tab.working_since ? t.accent : t.dim))
        .child(div().flex_1().min_w(0).truncate().text_size(12).child(`${link.space.name} · ${link.tab.name}`))
        .child(div().flex_none().text_size(11).text_color(t.dim).child("g"))))
      .when(!this.connected, (el) => el.child(btn("d-connect", this.connecting ? "Connecting…" : "Connect Sentry", (cx) => this.connect(cx), { primary: true })));
    const external = d?.external ?? [];
    const body = v_flex().gap(16).w_full()
      .child(actions)
      .child(v_flex().gap(2).child(div().px(6).pb(2).text_size(11).font_semibold().text_color(t.dim).child("Properties")).children(facts))
      .child(v_flex().gap(4)
        .child(h_flex().id("sp-links").h(22).px(6).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
          .on_mouse_down("left", stop).on_click((_e, cx) => this.openPicker("link", cx))
          .child(div().flex_1().text_size(11).font_semibold().text_color(t.dim).child("Linked issues")).child(div().text_size(13).text_color(t.dim).child("+")))
        .when(picking("link"), (el) => el.child(this.pickerView(t)))
        .children(external.map((x, n) => h_flex().id(`ext-${n}`).h(26).px(6).gap(6).items_center().rounded(6).text_size(12)
          .when(Boolean(x.url), (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click((_e, cx) => this.openUrl(x.url, cx)))
          .child(div().flex_1().min_w(0).truncate().text_color(x.pending ? t.dim : t.foreground).child(x.title))
          .when(Boolean(x.kind), (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(x.kind)))))
        .when(!external.length && !picking("link"), (el) => el.child(div().px(6).text_size(12).text_color(t.dim).child("None"))))
      .when(Boolean(d?.suspect), (el) => el.child(v_flex().gap(4)
        .child(div().px(6).text_size(11).font_semibold().text_color(t.dim).child("Suspect commit"))
        .child(div().px(6).text_size(12).child([d.suspect.id?.slice(0, 10), d.suspect.message].filter(Boolean).join(" · ")))
        .when(Boolean(d.suspect.author), (el) => el.child(div().px(6).text_size(11.5).text_color(t.dim).child(d.suspect.author)))));
    return inline ? body.p(12).rounded(8).border_1().border_color(t.border) : body;
  }

  pickView(t) {
    const issue = this.pick.issue, list = this.pick.list;
    const sel = Math.min(this.pick.sel, Math.max(0, (list?.length ?? 1) - 1));
    const rows = (list ?? []).map((c, n) => {
      const on = n === sel;
      const [what, where, note] = c.kind === "go" ? ["Go to its tab", `${c.space.name} · ${c.tab.name}`, c.tab.working_since ? "agent working" : ""]
        : c.kind === "worktree" ? ["New worktree", `${c.branch}  ←  ${tilde(c.folder)}`, this.config.worktreeMod ? "opens New worktree: pick a workflow there" : ""]
        : [c.space.name || "Space", tilde(c.folder), "new tab"];
      return h_flex().id(`pk-${n}`).h(40).px(12).gap(10).items_center().rounded(8).cursor_pointer()
        .bg(on ? t.selected : t.popover).hover((s) => s.bg(on ? t.selected : t.hover))
        .on_mouse_down("left", stop).on_click((_e, cx) => { if (on) this.startChoice(c, cx); else { this.pick.sel = n; cx.notify(); } })
        .child(div().w(14).flex_none().text_size(11).text_color(t.dim).child(n < 9 ? String(n + 1) : ""))
        .child(div().flex_none().font_semibold().child(what))
        .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(where))
        .when(Boolean(note), (el) => el.child(div().flex_none().text_size(11).text_color(t.accent).child(note)));
    });
    return v_flex().flex_1().min_h(0).w_full().p(16).gap(10)
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(15).font_semibold().child(`Where should ${this.agentName()} work on ${issue.shortId}?`))
        .when(!list, (el) => el.child(svg(`${ICON}/spinner.svg`).size(13).text_color(t.dim).spin(900)).child(div().text_size(11.5).text_color(t.dim).child("Finding the repo…"))))
      .child(div().text_size(12).text_color(t.muted).truncate().child(issue.title))
      .child(v_flex().id("pk-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar().children(rows))
      .child(div().text_size(11.5).text_color(t.dim).child("1–9 or ↑↓ Enter · Esc back"));
  }

  shortcutRows() {
    const agent = this.agentName();
    if (this.composing) return [["⌘↵", "Add the note"], ["⌥↵", `Ask ${agent} instead`], ["Esc", "Leave the note"]];
    const issue = [
      ["o", "Open in Sentry"], ["y", "Copy link"], ["i", "Copy id"],
      ["s", "Status"], ["⇧R", "Resolve"], ["⇧I", "Ignore until it escalates"], ["a", "Assign to me"], ["⇧A", "Assign to…"],
      ["c", `Work with ${agent}…`], ["w", `New worktree with ${agent}`], ["k", `Ask ${agent}`],
    ];
    if (this.mode === "detail") return [["Esc", "Back"], ...issue, ["p", "Priority"], ["m", "Add a note"], ["⇧L", "Link a Linear issue"], ["g", "Go to the agent's tab"], ["⌘R", "Refresh"], ["⌃/", "Shortcuts"]];
    return [["↑↓", "Move"], ["↵", "Open"], ["/", "Search, or paste an id or link"], ["1–4 · Tab", "Unresolved, For review, Escalating, Archived"],
      ["p", "Whose issues"], ["t", "Period"], ["f", "Sort"], ...issue, ["⌘R", "Refresh"], ["Esc", "Close"], ["⌃/", "Shortcuts"]];
  }

  shortcutsView(t) {
    return h_flex().id("shortcuts-back").absolute().inset_0().items_center().justify_center().bg("#0000002e")
      .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.shortcuts = false; cx.notify(); })
      .child(v_flex().id("shortcuts").w(460).max_h_full().p(14).gap(2).rounded(10).border_1().border_color(t.border).bg(t.popover).overflow_hidden()
        .on_mouse_down("left", stop).on_scroll_wheel((_e, cx) => cx.stop_propagation())
        .child(div().pb(8).text_size(13).font_semibold().child("Shortcuts"))
        .children(this.shortcutRows().map(([key, label], n) => h_flex().id(`shortcut-${n}`).h(24).gap(12).items_center()
          .child(div().flex_1().text_size(12.5).child(label))
          .child(div().px(6).py(1).rounded(4).bg(t.selected).text_size(11.5).child(kbd(key))))));
  }

  footer(t) {
    const s = this.status;
    return h_flex().h(26).flex_none().px(12).gap(10).items_center().border_t(1).border_color(t.border).text_size(11)
      .child(div().flex_1().min_w(0).truncate().text_color(s ? (s.level === "error" ? t.blocked : s.level === "success" ? t.done : t.muted) : t.dim).child(s?.text ?? ""))
      .when(s?.kind === "auth", (el) => el.child(this.button(t, "f-connect", this.connecting ? "Connecting…" : "Connect Sentry", (cx) => this.connect(cx), { primary: true }).h(20).px(8).text_size(11)))
      .when(s?.level === "error" && this.errors.length > 0, (el) => el.child(this.button(t, "f-copy-error", "Copy error",
        (cx) => { cx.write_to_clipboard(this.errorReport()); this.say("Copied the error log", cx, "success"); }).h(20).px(8).text_size(11)))
      .child(div().flex_none().text_color(t.dim).child(this.me?.name ?? ""))
      .child(div().id("shortcuts-hint").px(6).rounded(4).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", stop).on_click((_e, cx) => { this.shortcuts = !this.shortcuts; cx.notify(); }).child(kbd("Shortcuts ⌃/")));
  }
}
