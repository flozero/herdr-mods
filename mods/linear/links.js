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

export async function linkedIssue({ list, read }, texts, keys) {
  const names = (await list()).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  for (const id of namedIn(names, texts)) {
    try {
      const v = JSON.parse((await read(`${id}.json`)) ?? "null");
      const hit = issueIn(Array.isArray(v?.links) ? v.links : [], keys);
      if (hit) return hit;
    } catch {}
  }
  return null;
}
