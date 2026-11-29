// What the person sees of the canvas, shared with the canvas through two hidden files next to the drawing:
// the canvas writes `.<name>.view.json` ({ x, y, width, height, zoom, applied }: the visible part of the drawing
// in canvas coordinates) and reads `.<name>.view-request.json`, which set_view writes ({ seq, at, fit | center, zoom }).

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 30;
const DEFAULT_VIEW = { x: 0, y: 0, width: 800, height: 600, zoom: 1 };

export function viewFiles(file) {
  const i = file.lastIndexOf("/");
  const dir = file.slice(0, i) || "/", base = file.slice(i + 1);
  return { state: `${dir}/.${base}.view.json`, request: `${dir}/.${base}.view-request.json` };
}

const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** [x1, y1, x2, y2] around these elements (arrows and lines by their points), their labels included. */
export function boundsOf(elements, ids) {
  const live = elements.filter((e) => !e.isDeleted);
  let picked = live;
  if (ids) {
    const want = new Set(ids);
    const missing = ids.filter((id) => !live.some((e) => e.id === id));
    if (missing.length) throw new Error(`no shape ${missing.join(", ")} (read_canvas lists the ids)`);
    picked = live.filter((e) => want.has(e.id) || (e.containerId && want.has(e.containerId)));
  }
  if (!picked.length) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const e of picked) {
    const pts = Array.isArray(e.points) && e.points.length ? e.points.map(([px, py]) => [e.x + px, e.y + py]) : [[e.x, e.y], [e.x + (e.width ?? 0), e.y + (e.height ?? 0)]];
    for (const [px, py] of pts) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
  }
  return [x1, y1, x2, y2];
}

/** The request set_view sends the canvas, from what it shows now (`view`) and the tool's arguments. */
export function planView(view, args, elements) {
  const v = { ...DEFAULT_VIEW, ...(view ?? {}) };
  const num = (k) => {
    if (args[k] === undefined || args[k] === null) return undefined;
    const n = Number(args[k]);
    if (!Number.isFinite(n)) throw new Error(`${k} must be a number`);
    return n;
  };
  const zoom = num("zoom"), zoomBy = num("zoomBy"), x = num("x"), y = num("y"), panX = num("panX") ?? 0, panY = num("panY") ?? 0;
  if (zoom !== undefined && zoom <= 0) throw new Error("zoom must be above 0 (1 is 100%)");
  if (zoomBy !== undefined && zoomBy <= 0) throw new Error("zoomBy must be above 0 (2 zooms in, 0.5 out)");
  if (args.fit !== undefined && args.fit !== null) {
    const ids = args.fit === "all" ? null : Array.isArray(args.fit) ? args.fit.map(String) : [String(args.fit)];
    const b = boundsOf(elements, ids);
    if (!b) throw new Error("the canvas is empty: nothing to fit");
    const req = { fit: [b[0] + panX, b[1] + panY, b[2] + panX, b[3] + panY] };
    if (zoom !== undefined) req.zoom = clampZoom(zoom);
    return req;
  }
  const center = [(x ?? v.x + v.width / 2) + panX, (y ?? v.y + v.height / 2) + panY];
  return { center, zoom: clampZoom(zoom ?? v.zoom * (zoomBy ?? 1)) };
}

/** Whether any of these boxes [x1, y1, x2, y2] is outside the view. */
export function outside(view, box) {
  if (!view || !box) return false;
  return box[0] < view.x || box[1] < view.y || box[2] > view.x + view.width || box[3] > view.y + view.height;
}

export const describeView = (v) => {
  const r = (n) => Math.round(n);
  return { x: r(v.x), y: r(v.y), width: r(v.width), height: r(v.height), zoom: Math.round(v.zoom * 100) / 100 };
};
