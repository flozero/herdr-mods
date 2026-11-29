import test from "node:test";
import assert from "node:assert/strict";
import { watchesOf } from "../mods/linear/cli/linear-me.mjs";

const at = "2026-11-28T12:00:00.000Z";

test("a merge request or pipeline watch is keyed by an issue id or by a slug", () => {
  const labels = {
    "linear.mr.ABC-123": `group/project!7@${at}`,
    "linear.mr.add-export-button": `group/project!8@${at}`,
    "linear.pipeline.add-export-button": "group/project#42",
  };
  assert.deepEqual(watchesOf({ labels }), [
    { kind: "mr", id: "ABC-123", value: `group/project!7@${at}` },
    { kind: "mr", id: "add-export-button", value: `group/project!8@${at}` },
    { kind: "pipeline", id: "add-export-button", value: "group/project#42" },
  ]);
});

test("a comments watch is only for a Linear issue id", () => {
  const labels = { "linear.watch.ABC-123": at, "linear.watch.add-export-button": at };
  assert.deepEqual(watchesOf({ labels }), [{ kind: "comments", id: "ABC-123", value: at }]);
});

test("a watch with a malformed key or target is ignored", () => {
  const labels = { "linear.mr.bad slug": `group/project!7@${at}`, "linear.mr.-slug": `group/project!7@${at}`, "linear.pipeline.ok": "not-a-pipeline", "linear.mr.ok": "" };
  assert.deepEqual(watchesOf({ labels }), []);
});
