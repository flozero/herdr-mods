import test from "node:test";
import assert from "node:assert/strict";
import { linksFile } from "../mods/sentry/links.js";
import { namedIn, issueIn, linkedIssue } from "../mods/linear/links.js";

test("an id is found in a branch, a folder or a tab, whole only", () => {
  assert.deepEqual(namedIn(["APP-C7A", "APP-C7", "WIDGET-1"], ["florent.giraud/sentry-app-c7a", null]), ["APP-C7A"]);
  assert.deepEqual(namedIn(["APP-C7A"], ["APP-C7A"]), ["APP-C7A"]);
  assert.deepEqual(namedIn(["APP-C7A"], ["main"]), []);
});

test("the linked issue is the first link with a known team key", () => {
  assert.equal(issueIn(["https://acme.sentry.io/issues/1", "https://linear.app/acme/issue/ABC-42/fix-it"], ["ABC"]), "ABC-42");
  assert.equal(issueIn(["https://linear.app/acme/issue/ENG-42"], ["ABC"]), null);
});

test("a mod shares an item's links, another finds its issue from the branch", async () => {
  const f = linksFile("/l", "APP-C7A", "sentry", "https://acme.sentry.io/issues/1", ["https://linear.app/acme/issue/ABC-42", "", null]);
  assert.equal(f.path, "/l/APP-C7A.json");
  assert.deepEqual(JSON.parse(f.text).links, ["https://linear.app/acme/issue/ABC-42"]);
  assert.equal(linksFile("/l", "../x", "sentry", null, []), null);
  const files = { "APP-C7A.json": f.text, "OTHER-1.json": "{" };
  const io = { list: async () => Object.keys(files), read: async (n) => files[n] ?? null };
  assert.equal(await linkedIssue(io, ["ada/sentry-app-c7a"], ["ABC"]), "ABC-42");
  assert.equal(await linkedIssue(io, ["main", "other-1"], ["ABC"]), null);
  assert.equal(await linkedIssue({ list: async () => [], read: async () => null }, ["APP-C7A"], ["ABC"]), null);
});
