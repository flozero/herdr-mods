const SAFE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function linksFile(dir, id, from, url, links) {
  if (!SAFE.test(String(id ?? ""))) return null;
  const body = { id, from, url: url ?? null, links: [...new Set(links.filter((x) => typeof x === "string" && x))] };
  return { path: `${dir}/${id}.json`, text: `${JSON.stringify(body, null, 2)}\n` };
}
