// OpenTofu: until `tofu init` has written the module list, tofu-ls takes `module.<name>.<output>` to the module block only.
// With a local source (`./`, `../`), the output is found by reading the module's folder.

const NAME = "[A-Za-z_][A-Za-z0-9_-]*";
const REFERENCE = new RegExp(`\\bmodule\\.(${NAME})\\.(${NAME})(?:\\.${NAME}|\\[[^\\]\\n]*\\])*`, "g");

// The module and output of `module.<name>.<output>…` when the cursor is on the output or after it, not on `module.<name>`.
export function moduleOutputAt(line, character) {
  for (const match of line.matchAll(REFERENCE)) {
    const start = match.index + "module.".length + match[1].length + 1;
    if (character >= start && character <= match.index + match[0].length) return { module: match[1], output: match[2] };
  }
  return null;
}

// The local folder a `module "<name>"` block's text takes its source from, or null (another block, a registry or git source).
export function localSource(block, name) {
  if (!new RegExp(`^\\s*module\\s+"${name}"`).test(block)) return null;
  return /^\s*source\s*=\s*"(\.\.?\/[^"]*)"/m.exec(block)?.[1] ?? null;
}

// Where `output "<name>"` is declared in a file's text: the position of its name, or null.
export function outputIn(text, name) {
  const lines = text.split("\n");
  for (let line = 0; line < lines.length; line++) {
    const match = new RegExp(`^(\\s*output\\s+")${name}"`).exec(lines[line]);
    if (match) return { line, character: match[1].length };
  }
  return null;
}

// `folder` joined with a relative path, its `.` and `..` resolved.
export function joinPath(folder, relative) {
  const parts = folder.split("/");
  for (const part of relative.split("/")) {
    if (part === "..") parts.length > 1 && parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/") || "/";
}
