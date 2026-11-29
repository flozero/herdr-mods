// A drawing as SVG, for export_png: the shapes, arrows and text of an Excalidraw scene, drawn
// plainly (no hand-drawn strokes). rsvg-convert turns it into a PNG.

const MARGIN = 24;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paint = (c, fallback) => (!c || c === "transparent" ? fallback : c);

function bounds(els) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const e of els) {
    const pts = e.points?.length ? e.points.map(([px, py]) => [e.x + px, e.y + py]) : [[e.x, e.y], [e.x + (e.width ?? 0), e.y + (e.height ?? 0)]];
    for (const [px, py] of pts) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
  }
  return Number.isFinite(x1) ? { x1, y1, x2, y2 } : { x1: 0, y1: 0, x2: 100, y2: 100 };
}

function stroke(e) {
  const dash = e.strokeStyle === "dashed" ? ' stroke-dasharray="8 6"' : e.strokeStyle === "dotted" ? ' stroke-dasharray="2 5"' : "";
  return `stroke="${esc(paint(e.strokeColor, "#1e1e1e"))}" stroke-width="${e.strokeWidth ?? 2}"${dash}`;
}

// Hachure and cross-hatch backgrounds: diagonal lines in the background color, one pattern each.
function fillOf(e, defs) {
  const color = paint(e.backgroundColor, null);
  if (!color) return 'fill="none"';
  if (e.fillStyle !== "hachure" && e.fillStyle !== "cross-hatch" && e.fillStyle !== "zigzag") return `fill="${esc(color)}"`;
  const id = `fill-${e.fillStyle}-${color.replace(/[^0-9a-z]/gi, "")}`;
  if (!defs.has(id)) {
    const w = Math.max(1, (e.strokeWidth ?? 2) / 2);
    const lines = `<path d="M0,10 L10,0" stroke="${esc(color)}" stroke-width="${w}"/>` + (e.fillStyle === "cross-hatch" ? `<path d="M0,0 L10,10" stroke="${esc(color)}" stroke-width="${w}"/>` : "");
    defs.set(id, `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse">${lines}</pattern>`);
  }
  return `fill="url(#${id})"`;
}

/** A line through its points: straight segments, or a smooth curve (Catmull-Rom) when it is round. */
function linePath(pts, round) {
  if (!round || pts.length < 3) return `M${pts.map((p) => p.join(",")).join(" L")}`;
  let d = `M${pts[0].join(",")}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1.join(",")} ${c2.join(",")} ${p2.join(",")}`;
  }
  return d;
}

const FONT_STACK = { 3: "JetBrains Mono, Menlo, monospace", 8: "JetBrains Mono, Menlo, monospace" };

function shape(e, byId = {}, bg = "#ffffff", defs = new Map()) {
  const body = shapeBody(e, byId, bg, defs);
  return body && (e.opacity ?? 100) < 100 ? `<g opacity="${Math.max(0, e.opacity) / 100}">${body}</g>` : body;
}

function shapeBody(e, byId, bg, defs) {
  const fill = fillOf(e, defs);
  if (e.type === "rectangle") {
    const r = e.roundness ? Math.min(12, Math.min(e.width, e.height) / 4) : 0;
    return `<rect x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" rx="${r}" ${fill} ${stroke(e)}/>`;
  }
  if (e.type === "ellipse") return `<ellipse cx="${e.x + e.width / 2}" cy="${e.y + e.height / 2}" rx="${e.width / 2}" ry="${e.height / 2}" ${fill} ${stroke(e)}/>`;
  if (e.type === "diamond") {
    const cx = e.x + e.width / 2, cy = e.y + e.height / 2;
    if (e.roundness) {
      const r = Math.min(e.width, e.height) * 0.08;
      const k = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const c = [[cx, e.y], [e.x + e.width, cy], [cx, e.y + e.height], [e.x, cy]];
      const side = Math.hypot(e.width / 2, e.height / 2), t = Math.min(0.45, r / side);
      let d = "";
      c.forEach((p, i) => {
        const prev = c[(i + 3) % 4], next = c[(i + 1) % 4];
        const a = k(p, prev, t), b = k(p, next, t);
        d += `${i ? " L" : "M"}${a.join(",")} Q${p.join(",")} ${b.join(",")}`;
      });
      return `<path d="${d} Z" ${fill} ${stroke(e)}/>`;
    }
    return `<polygon points="${cx},${e.y} ${e.x + e.width},${cy} ${cx},${e.y + e.height} ${e.x},${cy}" ${fill} ${stroke(e)}/>`;
  }
  if (e.type === "arrow" || e.type === "line") {
    const pts = (e.points ?? [[0, 0], [e.width ?? 0, e.height ?? 0]]).map(([px, py]) => [e.x + px, e.y + py]);
    const round = Boolean(e.roundness) && !e.elbowed;
    const line = round && pts.length > 2
      ? `<path d="${linePath(pts, true)}" fill="none" ${stroke(e)} stroke-linecap="round" stroke-linejoin="round"/>`
      : `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" ${stroke(e)} stroke-linecap="round" stroke-linejoin="round"/>`;
    if (e.type === "line" || pts.length < 2) return line;
    const heads = [];
    const end = e.endArrowhead === undefined ? "arrow" : e.endArrowhead;
    if (end) heads.push(head(pts.at(-2), pts.at(-1), e, end, bg));
    if (e.startArrowhead) heads.push(head(pts[1], pts[0], e, e.startArrowhead, bg));
    return [line, ...heads].join("");
  }
  if (e.type === "text") {
    const size = e.fontSize ?? 20, lh = size * (e.lineHeight ?? 1.25);
    const lines = String(e.text ?? "").split("\n");
    const anchor = e.textAlign === "center" ? "middle" : e.textAlign === "right" ? "end" : "start";
    const x = anchor === "middle" ? e.x + e.width / 2 : anchor === "end" ? e.x + e.width : e.x;
    const top = e.y + (lh - size) / 2 + size * 0.85;
    const spans = lines.map((l, i) => `<tspan x="${x}" y="${top + i * lh}">${esc(l) || " "}</tspan>`).join("");
    const onArrow = byId[e.containerId]?.type === "arrow";
    const plate = onArrow ? `<rect x="${e.x - 4}" y="${e.y - 2}" width="${e.width + 8}" height="${e.height + 4}" fill="${esc(bg)}"/>` : "";
    return `${plate}<text font-family="${FONT_STACK[e.fontFamily] ?? "Helvetica, Arial, sans-serif"}" font-size="${size}" fill="${esc(paint(e.strokeColor, "#1e1e1e"))}" text-anchor="${anchor}">${spans}</text>`;
  }
  return "";
}

// The head at tip b of segment a→b, in each of excalidraw.com's kinds.
function head([ax, ay], [bx, by], e, kind = "arrow", bg = "#ffffff") {
  const a = Math.atan2(by - ay, bx - ax);
  const color = esc(paint(e.strokeColor, "#1e1e1e"));
  const sw = e.strokeWidth ?? 2;
  const len = 10 + sw * 2;
  const at = (back, side) => [bx - back * Math.cos(a) - side * Math.sin(a), by - back * Math.sin(a) + side * Math.cos(a)];
  const pts = (list) => list.map((p) => p.join(",")).join(" ");
  const line = `stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;
  const filled = (outline) => `fill="${outline ? esc(bg) : color}" ${line}`;
  if (kind === "triangle" || kind === "triangle_outline") return `<polygon points="${pts([[bx, by], at(len, len * 0.5), at(len, -len * 0.5)])}" ${filled(kind.endsWith("outline"))}/>`;
  if (kind === "diamond" || kind === "diamond_outline") return `<polygon points="${pts([[bx, by], at(len * 0.6, len * 0.35), at(len * 1.2, 0), at(len * 0.6, -len * 0.35)])}" ${filled(kind.endsWith("outline"))}/>`;
  if (kind === "circle" || kind === "circle_outline" || kind === "dot") {
    const r = len * 0.35;
    const [cx, cy] = at(r, 0);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" ${filled(kind === "circle_outline")}/>`;
  }
  if (kind === "bar") return `<polyline points="${pts([at(0, len * 0.5), at(0, -len * 0.5)])}" fill="none" ${line}/>`;
  const spread = (25 * Math.PI) / 180;
  const wing = (d) => [bx - len * Math.cos(a + d), by - len * Math.sin(a + d)];
  return `<polyline points="${pts([wing(spread), [bx, by], wing(-spread)])}" fill="none" ${line}/>`;
}

const ORDER = { rectangle: 0, ellipse: 0, diamond: 0, line: 1, arrow: 1, text: 2 };

export function toSvg(doc) {
  const els = (doc?.elements ?? []).filter((e) => !e.isDeleted && e.type in ORDER);
  const b = bounds(els);
  const w = Math.ceil(b.x2 - b.x1 + MARGIN * 2), h = Math.ceil(b.y2 - b.y1 + MARGIN * 2);
  const bg = paint(doc?.appState?.viewBackgroundColor, "#ffffff");
  const byId = Object.fromEntries(els.map((e) => [e.id, e]));
  const defs = new Map();
  const body = [...els].sort((a, c) => ORDER[a.type] - ORDER[c.type]).map((e) => shape(e, byId, bg, defs)).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${b.x1 - MARGIN} ${b.y1 - MARGIN} ${w} ${h}">
${defs.size ? `<defs>${[...defs.values()].join("")}</defs>\n` : ""}<rect x="${b.x1 - MARGIN}" y="${b.y1 - MARGIN}" width="${w}" height="${h}" fill="${esc(bg)}"/>
${body}
</svg>
`;
}
