// A comment on lines edited in the editor becomes a suggestion: the committed lines it is anchored on, and what replaces them.
import test from "node:test";
import assert from "node:assert/strict";
import { suggestionFrom } from "../mods/code/review/diff.js";

const before = ["a", "b", "c", "d"];

test("a changed line suggests its new text on the old one", () => {
  assert.deepEqual(suggestionFrom(before, ["a", "B", "c", "d"], 2, 2), { start: 2, end: 2, code: "b", suggestion: "B", from: 2, to: 2 });
});

test("added lines are anchored on the line above, which the suggestion repeats", () => {
  assert.deepEqual(suggestionFrom(before, ["a", "b", "x", "y", "c", "d"], 3, 4), { start: 2, end: 2, code: "b", suggestion: "b\nx\ny", from: 2, to: 4 });
  assert.deepEqual(suggestionFrom(before, ["x", "a", "b", "c", "d"], 1, 1), { start: 1, end: 1, code: "a", suggestion: "x\na", from: 1, to: 2 });
});

test("a deleted line suggests nothing in its place", () => {
  assert.deepEqual(suggestionFrom(before, ["a", "c", "d"], 1, 2), { start: 2, end: 2, code: "b", suggestion: "", from: 2, to: 1 });
});

test("lines without edits give no suggestion", () => {
  assert.equal(suggestionFrom(before, before, 1, 4), null);
  assert.equal(suggestionFrom(before, ["a", "b", "c", "D"], 1, 2), null);
});
