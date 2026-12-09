// Pure helpers for the file tree's operations (new, rename / move, delete) and for colouring a patch file.

// A path typed in the tree's field, relative to the repository: "./a//b/" is "a/b". Null when it leaves the repository or names nothing.
export function cleanPath(input) {
  const text = String(input ?? "").trim();
  if (!text || text.startsWith("/") || text.startsWith("~")) return null;
  const parts = text.split("/").filter((part) => part && part !== ".");
  if (!parts.length || parts.some((part) => part === "..")) return null;
  return parts.join("/");
}

// Where `path` is once `from` (a file or a folder) has moved to `to`; null when the move doesn't touch it.
export function movedPath(path, from, to) {
  if (path === from) return to;
  if (path.startsWith(`${from}/`)) return `${to}${path.slice(from.length)}`;
  return null;
}

export const isInside = (path, folder) => path === folder || path.startsWith(`${folder}/`);

export const isPythonEnv = (path, root) =>
  /\/site-packages\/[^/]+\.pth$/.test(path) || /\/pyvenv\.cfg$/.test(path) || path === `${root}/.venv` || path === `${root}/venv`;

// The folder a new file or folder goes in, from the row that was right-clicked: the folder itself, a file's folder, the root.
export function folderFor(row) {
  if (!row) return "";
  if (row.kind === "folder") return row.path;
  const at = row.path.lastIndexOf("/");
  return at < 0 ? "" : row.path.slice(0, at);
}

export function splitLine(input, root = "") {
  let text = String(input ?? "").trim();
  if (root && text.startsWith(`${root}/`)) text = text.slice(root.length + 1);
  const match = /^(.*?):(\d+)(?::(\d+))?:?$/.exec(text);
  if (!match || !match[1]) return { path: text, line: null, character: null };
  return { path: match[1], line: Number(match[2]), character: match[3] ? Number(match[3]) : null };
}

const PATCH_EXTENSIONS = new Set(["patch", "diff", "rej"]);
export const isPatch = (path) => PATCH_EXTENSIONS.has((/\.([^./]+)$/.exec(path)?.[1] ?? "").toLowerCase());

export const PATCH_COLORS = { add: "#22c55e2e", del: "#ef444430", hunk: "#3b82f630", head: "#80808026" };

// One background per line of a patch: added, deleted, the hunk headers and the file headers.
export function patchHighlights(text) {
  const out = [];
  String(text ?? "").split("\n").forEach((line, i) => {
    const kind = /^(diff |index |--- |\+\+\+ |new file mode|deleted file mode|rename (from|to) |similarity index)/.test(line) ? "head"
      : line.startsWith("@@") ? "hunk"
      : line.startsWith("+") ? "add"
      : line.startsWith("-") ? "del"
      : null;
    if (kind) out.push({ range: { start: { line: i, character: 0 }, end: { line: i + 1, character: 0 } }, color: PATCH_COLORS[kind] });
  });
  return out;
}
