const LINKBACK = "<!-- linear-linkback -->";

export const isLinkback = (note) => String(note?.body ?? "").trimStart().startsWith(LINKBACK);

export function linearIssues(threads) {
  const out = new Map();
  for (const note of (threads ?? []).flatMap((x) => x.notes ?? [])) {
    if (!isLinkback(note)) continue;
    const m = note.body.match(/<a href="(https:\/\/linear\.app\/[^"]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)[^"]*)">([^<]*)<\/a>/);
    if (!m) continue;
    const id = m[2].toUpperCase();
    const title = m[3].trim().replace(new RegExp(`^${id}\\s*`, "i"), "");
    if (!out.has(id)) out.set(id, { id, title, url: m[1] });
  }
  return [...out.values()];
}
