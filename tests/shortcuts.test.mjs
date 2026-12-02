import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const COPIES = ["code", "linear", "sentry", "gitlab-review"].map((m) => join(here, "../mods", m, "shortcuts.js"));
const { filterShortcuts } = await import(COPIES[0]);

const ROWS = [["⌘R", "Refresh"], ["r", "Reply"], ["⇧R", "Resolve"], ["Esc", "Close"], ["⌘↵", "Add to your review"], ["ctrl-shift-h", "Show the shortcuts"], ["p", "Priorité"]];
const labels = (rows) => rows.map(([, label]) => label);

test("every mod carries the same shortcuts.js", () => {
  const first = readFileSync(COPIES[0], "utf8");
  for (const file of COPIES) assert.equal(readFileSync(file, "utf8"), first, file);
});

test("an empty search keeps every row, in order", () => {
  assert.deepEqual(filterShortcuts(ROWS, ""), ROWS);
  assert.deepEqual(filterShortcuts(ROWS, "   "), ROWS);
});

test("words of the label, in any case and order", () => {
  assert.deepEqual(labels(filterShortcuts(ROWS, "REVIEW your")), ["Add to your review"]);
  assert.deepEqual(labels(filterShortcuts(ROWS, "show")), ["Show the shortcuts"]);
});

test("accents don't count", () => {
  assert.deepEqual(labels(filterShortcuts(ROWS, "priorite")), ["Priorité"]);
});

test("the key's symbols are searched as words, and a row whose key it names comes first", () => {
  assert.deepEqual(labels(filterShortcuts(ROWS, "cmd r")), ["Refresh", "Add to your review"]);
  assert.deepEqual(labels(filterShortcuts(ROWS, "shift r")), ["Resolve", "Show the shortcuts"]);
  assert.deepEqual(labels(filterShortcuts(ROWS, "enter")), ["Add to your review"]);
  assert.deepEqual(labels(filterShortcuts(ROWS, "escape")), ["Close"]);
  assert.deepEqual(labels(filterShortcuts(ROWS, "ctrl-shift-h")), ["Show the shortcuts"]);
});

test("nothing matches", () => {
  assert.deepEqual(filterShortcuts(ROWS, "zzz"), []);
});
