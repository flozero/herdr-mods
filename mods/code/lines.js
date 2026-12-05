// Line edits on the editor's text. Offsets are UTF-16, as the editor's selection is. Each operation takes the text and the selection
// ({ start, end }) and answers with the edit to make: replace text[from, to] with `text`, then select start..end. `first` and `last` are
// the lines (0-based) the edit touches, and `copy` the text a cut puts on the clipboard.
// It answers null when there is nothing to do (the first line moved up), and false when the key is not its to take (a cut with a selection).

const startOf = (text, at) => text.lastIndexOf("\n", at - 1) + 1;
const endOf = (text, at) => {
  const newline = text.indexOf("\n", at);
  return newline < 0 ? text.length : newline;
};
const lineOf = (text, at) => {
  let line = 0;
  for (let newline = text.indexOf("\n"); newline >= 0 && newline < at; newline = text.indexOf("\n", newline + 1)) line++;
  return line;
};

// The whole lines the selection covers; one that ends at the start of a line leaves that line out.
const span = (text, { start, end }) => {
  const from = startOf(text, start);
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  return { from, to: endOf(text, last), first: lineOf(text, from), last: lineOf(text, last) };
};

export function deleteLines(text, selection) {
  const { from, to, first, last } = span(text, selection);
  const column = selection.start - from;
  if (to < text.length) {
    const next = endOf(text, to + 1) - (to + 1);
    const at = from + Math.min(column, next);
    return { from, to: to + 1, text: "", start: at, end: at, first, last };
  }
  if (from === 0) return { from: 0, to, text: "", start: 0, end: 0, first, last };
  const newline = from - 1;
  const previous = startOf(text, newline);
  const at = previous + Math.min(column, newline - previous);
  return { from: newline, to, text: "", start: at, end: at, first, last };
}

export function cutLines(text, selection) {
  if (selection.start !== selection.end) return false;
  const { from, to } = span(text, selection);
  return { ...deleteLines(text, selection), copy: `${text.slice(from, to)}\n` };
}

export const moveLines = (step) => (text, selection) => {
  const { from, to, first, last } = span(text, selection);
  if (step < 0) {
    if (from === 0) return null;
    const above = startOf(text, from - 1);
    const shift = from - above;
    return { from: above, to, text: `${text.slice(from, to)}\n${text.slice(above, from - 1)}`, start: selection.start - shift, end: selection.end - shift, first: first - 1, last };
  }
  if (to >= text.length) return null;
  const below = endOf(text, to + 1);
  const shift = below - to;
  return { from, to: below, text: `${text.slice(to + 1, below)}\n${text.slice(from, to)}`, start: selection.start + shift, end: selection.end + shift, first, last: last + 1 };
};

export function duplicateLines(text, selection) {
  const { from, to, first, last } = span(text, selection);
  const copy = text.slice(from, to);
  const shift = copy.length + 1;
  return { from: to, to, text: `\n${copy}`, start: selection.start + shift, end: selection.end + shift, first, last };
}

// What a language server is told when the text goes from `before` to `after`: the one range of `before` that changed (LSP lines and
// UTF-16 characters) and the text replacing it. The common start and end are found by chunks, which the engine compares natively.
const CHUNK = 4096;
const high = (code) => code >= 0xd800 && code <= 0xdbff;
const positionAt = (text, at) => ({ line: lineOf(text, at), character: at - (at > 0 ? startOf(text, at) : 0) });
export function textChange(before, after) {
  if (before === after) return null;
  const most = Math.min(before.length, after.length);
  let head = 0;
  while (head + CHUNK <= most && before.substr(head, CHUNK) === after.substr(head, CHUNK)) head += CHUNK;
  while (head < most && before.charCodeAt(head) === after.charCodeAt(head)) head++;
  if (head > 0 && high(before.charCodeAt(head - 1))) head--;
  let tail = 0;
  const room = most - head;
  while (tail + CHUNK <= room && before.substr(before.length - tail - CHUNK, CHUNK) === after.substr(after.length - tail - CHUNK, CHUNK)) tail += CHUNK;
  while (tail < room && before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)) tail++;
  if (tail > 0 && tail < before.length - head && high(before.charCodeAt(before.length - tail - 1))) tail--;
  const start = positionAt(before, head);
  const end = positionAt(before, before.length - tail);
  return { range: { start, end }, text: after.slice(head, after.length - tail) };
}

// The cursor `step` lines up (negative) or down, on the same column when the line is long enough, stopping at the first and last lines.
export function jumpLines(text, at, step) {
  let start = at > 0 ? startOf(text, at) : 0;
  const column = at - start;
  for (let i = 0; i < -step && start > 0; i++) start = start > 1 ? startOf(text, start - 1) : 0;
  for (let i = 0; i < step; i++) {
    const newline = text.indexOf("\n", start);
    if (newline < 0) break;
    start = newline + 1;
  }
  return Math.min(start + column, endOf(text, start));
}
