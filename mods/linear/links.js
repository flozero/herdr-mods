const IDENT = /(?:^|[^a-z0-9])([a-z][a-z0-9]*)-(\d+)(?![0-9])/gi;

export function namedIn(names, texts) {
  const hay = texts.filter(Boolean).map((t) => String(t).toLowerCase());
  return names.filter((n) => {
    const re = new RegExp(`(?:^|[^a-z0-9])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`);
    return hay.some((t) => re.test(t));
  });
}

export function issueIn(texts, keys) {
  const known = new Set(keys);
  for (const text of texts) {
    for (const m of String(text ?? "").matchAll(IDENT)) {
      const key = m[1].toUpperCase();
      if (known.has(key)) return `${key}-${m[2]}`;
    }
  }
  return null;
}

export function titled(issues, id, keys) {
  const known = new Set(keys);
  const hit = issues.find((i) => i?.identifier && known.has(i.identifier.split("-")[0]) && namedIn([id], [i.title]).length);
  return hit?.identifier ?? null;
}

export async function linkedIssue({ list, read, search }, texts, keys) {
  const names = (await list()).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const ids = namedIn(names, texts);
  for (const id of ids) {
    try {
      const v = JSON.parse((await read(`${id}.json`)) ?? "null");
      const hit = issueIn(Array.isArray(v?.links) ? v.links : [], keys);
      if (hit) return hit;
    } catch {}
  }
  for (const id of ids) {
    const hit = titled(await search(id).catch(() => []), id, keys);
    if (hit) return hit;
  }
  return null;
}
