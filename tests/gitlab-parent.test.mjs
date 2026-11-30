import test from "node:test";
import assert from "node:assert/strict";
import { parentKey, parentChoices, defaultParent } from "../mods/gitlab-review/parent.js";

const main = "/home/user/dev/app";
const sp = [
  { id: "A", name: "app", folder: main, machine: null, active: false },
  { id: "O", name: "other", folder: "/home/user/dev/other", machine: null, active: false },
  { id: "B", name: "app", folder: `${main}/`, machine: null, active: false },
  { id: "R", name: "app", folder: main, machine: "box", active: false },
  { id: "W", name: "fix", folder: "/home/user/.herdr/worktrees/app/fix", machine: null, active: false },
];
const shown = (id) => sp.map((s) => ({ ...s, active: s.id === id }));

test("a new worktree's space can nest under the main checkouts of its repo on this machine", () => {
  assert.deepEqual(parentChoices(sp, main), [{ id: "A", label: "app · space 1" }, { id: "B", label: "app · space 3" }]);
});

test("the shown space is picked first, from a worktree's space the one it nests under, else the first", () => {
  const choices = parentChoices(sp, main);
  assert.equal(defaultParent(shown("B"), {}, choices), "B");
  assert.equal(defaultParent(shown("W"), { [parentKey("/home/user/.herdr/worktrees/app/fix/")]: "B" }, choices), "B");
  assert.equal(defaultParent(shown("O"), {}, choices), "A");
  assert.equal(defaultParent(shown("B"), {}, []), null);
});
