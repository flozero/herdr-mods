// The changes are read from `git diff`, whose a/ and b/ prefixes a person's config can change: diff.mnemonicPrefix
// writes c/, i/, w/ (and 1/, 2/ with --no-index), diff.noprefix none. The paths must come out the same.
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as code from "../mods/code/review/local.js";
import * as gitlab from "../mods/gitlab-review/local.js";

const CONFIGS = { mnemonicPrefix: "diff.mnemonicPrefix", noprefix: "diff.noprefix" };

function execWith(key) {
  const env = { ...process.env, GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: key, GIT_CONFIG_VALUE_0: "true", GIT_CONFIG_NOSYSTEM: "1" };
  return (cmd, args) => new Promise((resolve) => execFile(cmd, args, { env, maxBuffer: 1e8 },
    (error, stdout, stderr) => resolve({ code: error ? (typeof error.code === "number" ? error.code : 1) : 0, stdout, stderr })));
}

async function repo(exec) {
  const top = mkdtempSync(join(tmpdir(), "git-prefix-"));
  const git = (...args) => exec("git", ["-C", top, ...args]);
  await git("init", "-q", "-b", "main");
  await git("config", "user.email", "test@example.com");
  await git("config", "user.name", "Test");
  writeFileSync(join(top, "kept.txt"), "one\ntwo\n");
  writeFileSync(join(top, "gone.txt"), "bye\n");
  await git("add", ".");
  await git("commit", "-q", "-m", "first");
  writeFileSync(join(top, "kept.txt"), "one\nTWO\n");
  rmSync(join(top, "gone.txt"));
  writeFileSync(join(top, "fresh.txt"), "new\n");
  return top;
}

const summary = (files) => files.map((f) => [f.old_path, f.new_path, Boolean(f.deleted_file), Boolean(f.new_file)]).sort();
const EXPECTED = [["fresh.txt", "fresh.txt", false, true], ["gone.txt", "gone.txt", true, false], ["kept.txt", "kept.txt", false, false]].sort();

for (const [name, key] of Object.entries(CONFIGS)) {
  test(`code: the working changes have their real paths with ${key}`, async () => {
    const exec = execWith(key);
    const top = await repo(exec);
    try {
      const working = await code.workingDiff(exec, top);
      assert.deepEqual(summary(working.files), EXPECTED);
      assert.ok(working.files.find((f) => f.new_path === "kept.txt").rows.some((r) => r.kind === "add" && r.text === "TWO"));
    } finally {
      rmSync(top, { recursive: true, force: true });
    }
  });

  test(`code: a commit's files have their real paths with ${key}`, async () => {
    const exec = execWith(key);
    const top = await repo(exec);
    try {
      const commit = await code.commitDiff(exec, top, "HEAD");
      assert.deepEqual(commit.files.map((f) => f.new_path).sort(), ["gone.txt", "kept.txt"]);
    } finally {
      rmSync(top, { recursive: true, force: true });
    }
  });

  test(`gitlab-review: the local changes have their real paths with ${key}`, async () => {
    const exec = execWith(key);
    const top = await repo(exec);
    try {
      const local = await gitlab.branchDiff(exec, top);
      assert.deepEqual(summary(local.files), EXPECTED);
    } finally {
      rmSync(top, { recursive: true, force: true });
    }
  });
  void name;
}

test("code: a repository with no commit yet lists its files as changes", async () => {
  const exec = execWith("diff.noprefix");
  const top = mkdtempSync(join(tmpdir(), "git-unborn-"));
  await exec("git", ["-C", top, "init", "-q", "-b", "main"]);
  writeFileSync(join(top, "staged.rs"), "fn main() {}\n");
  writeFileSync(join(top, "loose.rs"), "fn f() {}\n");
  await exec("git", ["-C", top, "add", "staged.rs"]);
  const changes = await code.branchDiff(exec, top);
  assert.deepEqual(changes.files.map((f) => [f.new_path, f.state.uncommitted]).sort(), [["loose.rs", true], ["staged.rs", true]]);
  rmSync(top, { recursive: true, force: true });
});
