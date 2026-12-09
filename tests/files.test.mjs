import test from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { cleanPath, movedPath, isPythonEnv, folderFor, isPatch, patchHighlights, PATCH_COLORS, splitLine } = await import(join(dirname(fileURLToPath(import.meta.url)), "../mods/code/files.js"));

test("a typed path is cleaned, and can't leave the repository", () => {
  assert.equal(cleanPath(" ./src//a.js "), "src/a.js");
  assert.equal(cleanPath("src/new/"), "src/new");
  for (const bad of ["", "  ", "/etc/passwd", "~/x", "../x", "a/../../x", "./"]) assert.equal(cleanPath(bad), null, bad);
});

test("a move takes the files of a folder with it, and only them", () => {
  assert.equal(movedPath("src/a.js", "src/a.js", "lib/a.js"), "lib/a.js");
  assert.equal(movedPath("src/x/a.js", "src", "lib"), "lib/x/a.js");
  assert.equal(movedPath("srcs/a.js", "src", "lib"), null);
});

test("a new file goes in the folder clicked, or the folder of the file clicked", () => {
  assert.equal(folderFor({ kind: "folder", path: "src/x" }), "src/x");
  assert.equal(folderFor({ kind: "file", path: "src/x/a.js" }), "src/x");
  assert.equal(folderFor({ kind: "file", path: "a.js" }), "");
  assert.equal(folderFor(null), "");
});

test("a patch colours its added, deleted, hunk and header lines", () => {
  assert.ok(isPatch("fix.patch") && isPatch("a.DIFF") && !isPatch("patch.js"));
  const text = ["diff --git a/x b/x", "--- a/x", "+++ b/x", "@@ -1,2 +1,2 @@", " same", "-old", "+new"].join("\n");
  const colors = patchHighlights(text).map((h) => [h.range.start.line, h.color]);
  assert.deepEqual(colors, [[0, PATCH_COLORS.head], [1, PATCH_COLORS.head], [2, PATCH_COLORS.head], [3, PATCH_COLORS.hunk], [5, PATCH_COLORS.del], [6, PATCH_COLORS.add]]);
});

test("a path typed with :line (and :column) opens there, from the repository or its absolute path", () => {
  assert.deepEqual(splitLine("pyro/saturn/pipelines/materialization/search.py:221"), { path: "pyro/saturn/pipelines/materialization/search.py", line: 221, character: null });
  assert.deepEqual(splitLine("a/b.ts:3:7"), { path: "a/b.ts", line: 3, character: 7 });
  assert.deepEqual(splitLine("/r/a/b.ts:3:", "/r"), { path: "a/b.ts", line: 3, character: null });
  assert.deepEqual(splitLine("search"), { path: "search", line: null, character: null });
  assert.deepEqual(splitLine(":12"), { path: ":12", line: null, character: null });
});

test("a .pth of the venv, its pyvenv.cfg or the venv link changing is a new Python environment; other files aren't", () => {
  const root = "/r";
  for (const path of ["/r/dist/uv/venvs/python-default/lib/python3.14/site-packages/pyro.pth", "/r/.venv/pyvenv.cfg", "/r/venv", "/r/.venv"]) assert.ok(isPythonEnv(path, root), path);
  for (const path of ["/r/src/a.py", "/r/docs/site-packages/notes.md", "/r/sub/venv", "/r/a.pth"]) assert.ok(!isPythonEnv(path, root), path);
});
