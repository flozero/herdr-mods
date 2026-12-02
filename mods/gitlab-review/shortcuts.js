// The shortcuts window's search. The same file is in code, linear, sentry and gitlab-review (tests/shortcuts.test.mjs).
// A row is [key, label]. Every word typed must be in the row; case and accents don't count, and the key's
// symbols are also searched as words ("cmd r" finds ⌘R, "enter" finds ↵). Rows whose key is what was typed come first.

const WORDS = [
  ["⌘", "cmd command super"], ["⌃", "ctrl control"], ["⌥", "alt option opt"], ["⇧", "shift"],
  ["↵", "enter return"], ["⏎", "enter return"], ["⇥", "tab"], ["⌫", "backspace"],
  ["↑", "up"], ["↓", "down"], ["←", "left"], ["→", "right"], ["Esc", "escape"],
];

const fold = (text) => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (text) => fold(text).split(/[\s\-+,·/]+/).filter(Boolean);

function keyWords(key) {
  let spelled = String(key ?? "");
  for (const [symbol, said] of WORDS) spelled = spelled.split(symbol).join(` ${said} `);
  return words(spelled);
}

/** The rows that match `query`, the ones whose key it names first; every row when it is empty. */
export function filterShortcuts(rows, query) {
  const wanted = words(query);
  if (!wanted.length) return rows;
  const found = [];
  for (const row of rows) {
    const [key, label] = row;
    const keys = keyWords(key);
    const text = `${fold(label)} ${fold(key)} ${keys.join(" ")}`;
    if (!wanted.every((word) => text.includes(word))) continue;
    found.push({ row, first: wanted.every((word) => keys.includes(word)) ? 0 : 1 });
  }
  return found.sort((a, b) => a.first - b.first).map((f) => f.row);
}
