import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { restoreKeys, formatKeys } from "../mods/patcher/keys.js";

const here = dirname(fileURLToPath(import.meta.url));
const keysFile = (name) => JSON.parse(readFileSync(join(here, "../keys", name), "utf8"));

test("a keymap replaced from outside gets the mods' keys back", () => {
  const omarchy = { global: { "ctrl-shift-t": "tab.new", "alt-1": "tab.select:1" }, terminal: { "ctrl-shift-c": "terminal.copy" } };
  const herdr = keysFile("herdr.linux.json");
  const { keys, added } = restoreKeys(omarchy, [herdr]);
  assert.equal(keys.global["cmd-t"], "tab.new");
  assert.equal(keys.terminal["cmd-f"], "terminal.search");
  assert.equal(keys.global["ctrl-shift-t"], "tab.new");
  assert.ok(added.includes("global cmd-t") && added.includes("terminal cmd-f"));
  assert.equal(omarchy.global["cmd-t"], undefined, "the keymap read is not changed in place");
});

test("a key the person bound to something else is kept", () => {
  const { keys, added } = restoreKeys({ global: { "cmd-t": "space.new" } }, [{ global: { "cmd-t": "tab.new", "cmd-n": "space.new" } }]);
  assert.equal(keys.global["cmd-t"], "space.new");
  assert.deepEqual(added, ["global cmd-n"]);
});

test("nothing missing, nothing added", () => {
  const mine = { global: { "cmd-t": "tab.new" } };
  assert.deepEqual(restoreKeys(mine, [{ global: { "cmd-t": "tab.new" } }]).added, []);
  assert.deepEqual(restoreKeys(null, []).keys, {});
});

test("keys.json is written as the installers write it", () => {
  assert.equal(formatKeys({ global: { "cmd-t": "tab.new" } }), '{\n  "global": {\n    "cmd-t": "tab.new"\n  }\n}\n');
});
