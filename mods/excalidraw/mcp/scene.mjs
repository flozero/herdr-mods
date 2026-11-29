import { lineWidth } from "./metrics.mjs";

const SHAPES = new Set(["rectangle", "ellipse", "diamond"]);
const GAP = 6;
const FONT = 20;
const CHAR = 0.62;
const PAD = 5;
const LABEL_CHARS = { rectangle: 24, ellipse: 18, diamond: 14 };
const WORD_MAX = 40;

// The styles excalidraw.com's panel offers, as an agent names them.
export const FONT_FAMILIES = { "hand-drawn": 5, normal: 6, code: 8 };
const FAMILY_NAMES = { 1: "hand-drawn", 5: "hand-drawn", 2: "normal", 6: "normal", 7: "normal", 9: "normal", 3: "code", 8: "code" };
export const ARROWHEADS = ["arrow", "triangle", "triangle_outline", "circle", "circle_outline", "diamond", "diamond_outline", "bar"];
const LINEAR = new Set(["arrow", "line"]);

const rint = () => Math.floor(Math.random() * 2 ** 31);
const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

export function blankDocument() {
  return { type: "excalidraw", version: 2, source: "herdr-excalidraw-mcp", elements: [], appState: { viewBackgroundColor: "#ffffff" }, files: {} };
}

/** Width of a line in a font family: Excalifont measured, the others estimated as the editor does. */
export function measure(line, fontSize = FONT, family = 5) {
  const name = FAMILY_NAMES[family] ?? "hand-drawn";
  if (name === "hand-drawn") return lineWidth(line, fontSize);
  let w = 0;
  for (const ch of String(line)) w += (name === "code" ? 0.6 : ch === " " ? 0.3 : 0.55) * fontSize;
  return w;
}

export function textSize(text, fontSize = FONT, family = 5) {
  const lines = String(text).split("\n");
  return { width: Math.ceil(Math.max(...lines.map((l) => measure(l, fontSize, family)), 1)), height: Math.ceil(lines.length * fontSize * 1.25) };
}

const oneOf = (value, allowed, what) => {
  if (!allowed.includes(value)) throw new Error(`${what} must be one of ${allowed.join(", ")} (got ${JSON.stringify(value)})`);
  return value;
};

/** Writes the style properties given in `o` onto element `e`; what isn't given is left alone. */
export function applyStyle(e, o) {
  if (o.color !== undefined) e.strokeColor = o.color;
  if (o.fill !== undefined && e.type !== "text") e.backgroundColor = o.fill || "transparent";
  if (o.fillStyle !== undefined) e.fillStyle = oneOf(o.fillStyle, ["solid", "hachure", "cross-hatch", "zigzag"], "fillStyle");
  if (o.strokeWidth !== undefined) e.strokeWidth = Number(o.strokeWidth);
  if (o.dashed !== undefined) e.strokeStyle = o.dashed ? "dashed" : "solid";
  if (o.strokeStyle !== undefined) e.strokeStyle = oneOf(o.strokeStyle, ["solid", "dashed", "dotted"], "strokeStyle");
  if (o.roughness !== undefined) e.roughness = oneOf(Number(o.roughness), [0, 1, 2], "roughness");
  if (o.opacity !== undefined) e.opacity = Math.max(0, Math.min(100, Number(o.opacity)));
  if (o.edges !== undefined && (e.type === "rectangle" || e.type === "diamond")) e.roundness = oneOf(o.edges, ["sharp", "round"], "edges") === "round" ? { type: 3 } : null;
  if (o.arrowType !== undefined && LINEAR.has(e.type)) {
    const kind = oneOf(o.arrowType, e.type === "arrow" ? ["sharp", "round", "elbow"] : ["sharp", "round"], "arrowType");
    e.roundness = kind === "round" ? { type: 2 } : null;
    if (e.type === "arrow") {
      if (kind === "elbow" && !e.elbowed) Object.assign(e, { elbowed: true, fixedSegments: null, startIsSpecial: false, endIsSpecial: false });
      if (kind !== "elbow" && e.elbowed) { e.elbowed = false; e.fixedSegments = null; e.points = [e.points[0], e.points.at(-1)]; }
    }
  }
  for (const k of ["startArrowhead", "endArrowhead"]) {
    if (o[k] === undefined || e.type !== "arrow") continue;
    e[k] = o[k] === null || o[k] === "none" ? null : oneOf(o[k], ARROWHEADS, k);
  }
  return e;
}

const familyOf = (o, fallback = 5) => (o.fontFamily === undefined ? fallback : FONT_FAMILIES[oneOf(o.fontFamily, Object.keys(FONT_FAMILIES), "fontFamily")]);

export function wrap(text, maxChars) {
  const limit = Math.max(1, Math.floor(maxChars));
  return String(text).split("\n").flatMap((line) => {
    const out = [];
    let cur = "";
    for (const word of line.split(/\s+/).filter(Boolean)) {
      for (let w = word; w;) {
        if (!cur && w.length > limit) { out.push(w.slice(0, limit)); w = w.slice(limit); continue; }
        const next = cur ? `${cur} ${w}` : w;
        if (next.length <= limit) { cur = next; w = ""; } else { out.push(cur); cur = ""; }
      }
    }
    out.push(cur);
    return out;
  }).join("\n");
}

const innerScale = (type) => (type === "ellipse" ? Math.SQRT1_2 : type === "diamond" ? 0.5 : 1);

const innerOf = (shape) => {
  const k = innerScale(shape.type);
  return { width: Math.max(1, shape.width * k - PAD * 2), height: Math.max(1, shape.height * k - PAD * 2) };
};

const outerFor = (type, size) => {
  const k = innerScale(type);
  return { width: Math.ceil((size.width + PAD * 2) / k), height: Math.ceil((size.height + PAD * 2) / k) };
};

function fitLabel(shape, label) {
  const source = label.originalText ?? label.text;
  const word = Math.min(WORD_MAX, Math.max(1, ...String(source).split(/\s+/).map((w) => w.length)));
  const wordWidth = outerFor(shape.type, { width: Math.ceil(word * label.fontSize * CHAR), height: 0 }).width;
  if (shape.width < wordWidth) shape.width = wordWidth;
  const charsFit = innerOf(shape).width / (label.fontSize * CHAR);
  label.text = wrap(label.originalText ?? label.text, charsFit);
  Object.assign(label, textSize(label.text, label.fontSize));
  const need = outerFor(shape.type, label);
  if (shape.height < need.height) shape.height = need.height;
  if (shape.width < need.width) shape.width = need.width;
}

function base(type, o, id) {
  const e = {
    id, type, x: Number(o.x ?? 0), y: Number(o.y ?? 0), width: Number(o.width ?? 0), height: Number(o.height ?? 0), angle: 0,
    strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
    strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100,
    groupIds: [], frameId: null, roundness: SHAPES.has(type) && type !== "ellipse" ? { type: 3 } : type === "arrow" || type === "line" ? { type: 2 } : null,
    seed: rint(), version: 1, versionNonce: rint(), isDeleted: false, boundElements: [], updated: Date.now(), link: null, locked: false,
  };
  return applyStyle(e, o);
}

function textElement(text, o, id, container = null) {
  const fontSize = Number(o.fontSize ?? FONT);
  const fontFamily = familyOf(o);
  const size = textSize(text, fontSize, fontFamily);
  const at = container ? centerOf(container) : null;
  const { fill, fillStyle, edges, arrowType, startArrowhead, endArrowhead, ...textStyle } = o;
  return {
    ...base("text", textStyle, id), ...size,
    x: at ? at.x - size.width / 2 : Number(o.x ?? 0), y: at ? at.y - size.height / 2 : Number(o.y ?? 0),
    text: String(text), originalText: String(text), fontSize, fontFamily,
    textAlign: container ? "center" : oneOf(o.textAlign ?? o.align ?? "left", ["left", "center", "right"], "textAlign"), verticalAlign: container ? "middle" : "top",
    containerId: container?.id ?? null, autoResize: true, lineHeight: 1.25,
  };
}

/** A shape's middle; a line's is halfway along it, where excalidraw.com puts its label. */
const centerOf = (e) => {
  if (!(e.type === "arrow" || e.type === "line")) return { x: e.x + e.width / 2, y: e.y + e.height / 2 };
  const pts = e.points?.length ? e.points : [[0, 0]];
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let half = seg.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < seg.length; i++) {
    if (half <= seg[i] && seg[i] > 0) {
      const k = half / seg[i];
      return { x: e.x + pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y: e.y + pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k };
    }
    half -= seg[i];
  }
  return { x: e.x + pts[0][0], y: e.y + pts[0][1] };
};

export function edgePoint(e, toward) {
  const c = centerOf(e), hw = e.width / 2, hh = e.height / 2;
  const dx = toward.x - c.x, dy = toward.y - c.y;
  if (!dx && !dy) return c;
  let t;
  if (e.type === "ellipse") t = 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2);
  else if (e.type === "diamond") t = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
  else t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  const len = Math.hypot(dx, dy);
  const out = t * len + GAP;
  return { x: c.x + (dx / len) * out, y: c.y + (dy / len) * out };
}

/** Sets a line's points from absolute ones: the first becomes its position, as Excalidraw keeps them. */
function setPoints(a, abs) {
  const [x0, y0] = abs[0];
  a.x = x0;
  a.y = y0;
  a.points = abs.map(([x, y]) => [x - x0, y - y0]);
  const xs = a.points.map((p) => p[0]), ys = a.points.map((p) => p[1]);
  a.width = Math.max(...xs) - Math.min(...xs);
  a.height = Math.max(...ys) - Math.min(...ys);
}

const SIDES = { left: [0, 0.5], right: [1, 0.5], top: [0.5, 0], bottom: [0.5, 1] };

function sidePoint(e, side) {
  const [fx, fy] = SIDES[side];
  const out = { left: [-GAP, 0], right: [GAP, 0], top: [0, -GAP], bottom: [0, GAP] }[side];
  return [e.x + e.width * fx + out[0], e.y + e.height * fy + out[1]];
}

/** An elbow arrow: out of a side of each shape, then right angles, bound by a fixed point. */
function routeElbow(a, from, to, abs) {
  const s0 = from ? centerOf(from) : { x: abs[0][0], y: abs[0][1] };
  const e0 = to ? centerOf(to) : { x: abs.at(-1)[0], y: abs.at(-1)[1] };
  const across = Math.abs(e0.x - s0.x) >= Math.abs(e0.y - s0.y);
  const sideToward = (c, t) => (across ? (t.x >= c.x ? "right" : "left") : (t.y >= c.y ? "bottom" : "top"));
  let s = abs[0], e = abs.at(-1);
  if (from) {
    const side = sideToward(s0, e0);
    s = sidePoint(from, side);
    a.startBinding = { elementId: from.id, focus: 0, gap: GAP, fixedPoint: SIDES[side] };
  }
  if (to) {
    const side = sideToward(e0, s0);
    e = sidePoint(to, side);
    a.endBinding = { elementId: to.id, focus: 0, gap: GAP, fixedPoint: SIDES[side] };
  }
  const mid = across ? (s[0] + e[0]) / 2 : (s[1] + e[1]) / 2;
  const pts = across ? [s, [mid, s[1]], [mid, e[1]], e] : [s, [s[0], mid], [e[0], mid], e];
  setPoints(a, pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]));
}

/** Puts a line's ends on the edges of the shapes it joins; its bends stay where they are. */
function route(a, from, to) {
  const abs = (a.points?.length ? a.points : [[0, 0], [0, 0]]).map(([px, py]) => [a.x + px, a.y + py]);
  if (a.elbowed) return routeElbow(a, from, to, abs);
  const last = abs.length - 1;
  const towardStart = last > 1 ? { x: abs[1][0], y: abs[1][1] } : to ? centerOf(to) : { x: abs[last][0], y: abs[last][1] };
  const towardEnd = last > 1 ? { x: abs[last - 1][0], y: abs[last - 1][1] } : from ? centerOf(from) : { x: abs[0][0], y: abs[0][1] };
  if (from) { const p = edgePoint(from, towardStart); abs[0] = [p.x, p.y]; }
  if (to) { const p = edgePoint(to, towardEnd); abs[last] = [p.x, p.y]; }
  setPoints(a, abs);
}

/** A label back on the middle of its shape or line. */
function placeLabel(e, label) {
  const c = centerOf(e);
  label.x = c.x - label.width / 2;
  label.y = c.y - label.height / 2;
}

const bump = (e) => { e.version = (e.version ?? 1) + 1; e.versionNonce = rint(); e.updated = Date.now(); };
const live = (elements) => elements.filter((e) => !e.isDeleted);
const labelOf = (elements, e) => live(elements).find((x) => x.type === "text" && x.containerId === e.id) ?? null;

export function draw(elements, shapes) {
  const byId = new Map(live(elements).map((e) => [e.id, e]));
  const taken = new Set(elements.map((e) => e.id));
  const fresh = (want) => (want && !taken.has(String(want)) ? String(want) : rid());
  const created = [], out = [...elements];
  const add = (e) => { out.push(e); byId.set(e.id, e); taken.add(e.id); };
  for (const s of shapes.filter((x) => x.type !== "arrow" && x.type !== "line")) {
    const id = fresh(s.id);
    if (s.type === "text") { add(textElement(s.text ?? "", s, id)); created.push(id); continue; }
    if (!SHAPES.has(s.type)) throw new Error(`unknown shape type: ${s.type}`);
    const label = s.text ? outerFor(s.type, textSize(wrap(s.text, LABEL_CHARS[s.type]), s.fontSize ?? FONT)) : { width: 0, height: 0 };
    const shape = base(s.type, { ...s, width: s.width ?? Math.max(160, label.width + 30), height: s.height ?? Math.max(80, label.height + 20) }, id);
    add(shape);
    if (s.text) {
      const t = textElement(s.text, { color: s.color, opacity: s.opacity, fontFamily: s.fontFamily, fontSize: s.fontSize }, fresh(), shape);
      fitLabel(shape, t);
      Object.assign(t, { x: shape.x + shape.width / 2 - t.width / 2, y: shape.y + shape.height / 2 - t.height / 2 });
      shape.boundElements.push({ type: "text", id: t.id });
      add(t);
    }
    created.push(id);
  }
  for (const s of shapes.filter((x) => x.type === "arrow" || x.type === "line")) {
    const from = s.from ? byId.get(String(s.from)) : null, to = s.to ? byId.get(String(s.to)) : null;
    if (s.from && !from) throw new Error(`no shape with id ${s.from}`);
    if (s.to && !to) throw new Error(`no shape with id ${s.to}`);
    const id = fresh(s.id);
    const given = Array.isArray(s.points) && s.points.length >= 2 ? s.points.map(([px, py]) => [Number(px), Number(py)]) : null;
    const start = given ? given[0] : [Number(s.x ?? 0), Number(s.y ?? 0)];
    const abs = given ?? [start, [Number(s.x2 ?? s.x ?? 0), Number(s.y2 ?? s.y ?? 0)]];
    const arrow = {
      ...base(s.type, { ...s, arrowType: undefined, startArrowhead: undefined, endArrowhead: undefined }, id),
      x: start[0], y: start[1], points: abs.map(([px, py]) => [px - start[0], py - start[1]]),
      lastCommittedPoint: null, startArrowhead: null, endArrowhead: s.type === "arrow" ? "arrow" : null,
      startBinding: from ? { elementId: from.id, focus: 0, gap: GAP } : null, endBinding: to ? { elementId: to.id, focus: 0, gap: GAP } : null,
      ...(s.type === "arrow" ? { elbowed: false } : {}),
    };
    applyStyle(arrow, { arrowType: s.arrowType, startArrowhead: s.startArrowhead, endArrowhead: s.endArrowhead });
    route(arrow, from, to);
    if (from) from.boundElements = [...(from.boundElements ?? []), { type: "arrow", id }];
    if (to) to.boundElements = [...(to.boundElements ?? []), { type: "arrow", id }];
    add(arrow);
    if (s.text) {
      const t = textElement(s.text, { color: s.color, opacity: s.opacity, fontFamily: s.fontFamily, fontSize: s.fontSize ?? 16 }, fresh(), arrow);
      arrow.boundElements.push({ type: "text", id: t.id });
      add(t);
    }
    created.push(id);
  }
  return { elements: out, created };
}

export function update(elements, id, patch) {
  const byId = new Map(live(elements).map((e) => [e.id, e]));
  const e = byId.get(String(id));
  if (!e) throw new Error(`no shape with id ${id}`);
  const linear = LINEAR.has(e.type);
  if (linear && Array.isArray(patch.points) && patch.points.length >= 2) setPoints(e, patch.points.map(([px, py]) => [Number(px), Number(py)]));
  for (const k of ["x", "y", "width", "height"]) if (patch[k] !== undefined && !(linear && (k === "width" || k === "height"))) e[k] = Number(patch[k]);
  applyStyle(e, patch);
  if (linear) {
    // from/to: a shape id rewires that end, null or "" frees it.
    for (const [k, key] of [["from", "startBinding"], ["to", "endBinding"]]) {
      if (patch[k] === undefined) continue;
      const old = e[key]?.elementId;
      const target = patch[k] ? byId.get(String(patch[k])) : null;
      if (patch[k] && !target) throw new Error(`no shape with id ${patch[k]}`);
      if (old && old !== target?.id) {
        const was = byId.get(old);
        const other = key === "startBinding" ? e.endBinding?.elementId : e.startBinding?.elementId;
        if (was && other !== old) was.boundElements = (was.boundElements ?? []).filter((b) => b.id !== e.id);
        bump(was ?? e);
      }
      e[key] = target ? { elementId: target.id, focus: 0, gap: GAP } : null;
      if (target && !(target.boundElements ?? []).some((b) => b.id === e.id)) { target.boundElements = [...(target.boundElements ?? []), { type: "arrow", id: e.id }]; bump(target); }
    }
    route(e, byId.get(e.startBinding?.elementId), byId.get(e.endBinding?.elementId));
  }
  bump(e);
  let label = e.type === "text" ? e : labelOf(elements, e);
  if (!label && patch.text !== undefined && patch.text !== "") {
    label = textElement(patch.text, { color: e.strokeColor, fontFamily: patch.fontFamily, fontSize: patch.fontSize ?? (e.type === "arrow" ? 16 : FONT) }, rid(), e);
    e.boundElements = [...(e.boundElements ?? []), { type: "text", id: label.id }];
    elements.push(label);
  }
  if (label) {
    if (label !== e && (patch.color !== undefined || patch.opacity !== undefined)) applyStyle(label, { color: patch.color, opacity: patch.opacity });
    if (patch.text !== undefined) Object.assign(label, { text: String(patch.text), originalText: String(patch.text) });
    if (patch.fontSize !== undefined) label.fontSize = Number(patch.fontSize);
    if (patch.fontFamily !== undefined) label.fontFamily = familyOf(patch);
    if (patch.textAlign !== undefined) label.textAlign = oneOf(patch.textAlign, ["left", "center", "right"], "textAlign");
    if (patch.text !== undefined || patch.fontSize !== undefined || patch.fontFamily !== undefined) Object.assign(label, textSize(label.originalText ?? label.text, label.fontSize, label.fontFamily));
    bump(label);
  }
  if (label && label !== e && SHAPES.has(e.type)) fitLabel(e, label);
  if (label && label !== e) {
    placeLabel(e, label);
    bump(label);
  }
  for (const a of live(elements).filter((x) => x !== e && (x.startBinding?.elementId === e.id || x.endBinding?.elementId === e.id))) {
    route(a, byId.get(a.startBinding?.elementId), byId.get(a.endBinding?.elementId));
    const l = labelOf(elements, a);
    if (l) { placeLabel(a, l); bump(l); }
    bump(a);
  }
  return elements;
}

export function remove(elements, ids) {
  const gone = new Set(ids.map(String));
  for (const e of live(elements)) {
    if (e.startBinding && gone.has(e.startBinding.elementId)) gone.add(e.id);
    if (e.endBinding && gone.has(e.endBinding.elementId)) gone.add(e.id);
  }
  for (const e of live(elements)) {
    if (gone.has(e.id) || (e.containerId && gone.has(e.containerId))) { e.isDeleted = true; bump(e); }
  }
  return elements;
}

export function clear(elements) {
  for (const e of live(elements)) { e.isDeleted = true; bump(e); }
  return elements;
}

/** The styles that differ from what draw gives by default, named as draw and update_shape take them. */
function styleOf(e, label) {
  const out = {};
  if (e.backgroundColor && e.backgroundColor !== "transparent" && e.fillStyle && e.fillStyle !== "solid") out.fillStyle = e.fillStyle;
  if (e.type !== "text" && e.strokeWidth !== undefined && e.strokeWidth !== 2) out.strokeWidth = e.strokeWidth;
  if (e.strokeStyle && e.strokeStyle !== "solid") out.strokeStyle = e.strokeStyle;
  if (e.type !== "text" && e.roughness !== undefined && e.roughness !== 1) out.roughness = e.roughness;
  if (e.opacity !== undefined && e.opacity !== 100) out.opacity = e.opacity;
  if ((e.type === "rectangle" || e.type === "diamond") && !e.roundness) out.edges = "sharp";
  if (LINEAR.has(e.type)) {
    const kind = e.elbowed ? "elbow" : e.roundness ? "round" : "sharp";
    if (kind !== "round") out.arrowType = kind;
    if ((e.points?.length ?? 0) > 2 && !e.elbowed) out.points = e.points.map(([px, py]) => [Math.round(e.x + px), Math.round(e.y + py)]);
  }
  if (e.type === "arrow") {
    if (e.startArrowhead) out.startArrowhead = e.startArrowhead;
    if ((e.endArrowhead ?? null) !== "arrow") out.endArrowhead = e.endArrowhead ?? "none";
  }
  const t = e.type === "text" ? e : label;
  if (t) {
    const family = FAMILY_NAMES[t.fontFamily] ?? "hand-drawn";
    if (family !== "hand-drawn") out.fontFamily = family;
    const size = t.containerId && e.type === "arrow" ? 16 : FONT;
    if (t.fontSize !== undefined && t.fontSize !== size) out.fontSize = t.fontSize;
    if (e.type === "text" && t.textAlign && t.textAlign !== "left") out.textAlign = t.textAlign;
  }
  return out;
}

export function summarize(elements) {
  const all = live(elements);
  return all.filter((e) => !(e.type === "text" && e.containerId)).map((e) => {
    const bound = labelOf(all, e);
    const label = e.type === "text" ? e.text : bound?.originalText ?? bound?.text;
    return {
      id: e.id, type: e.type, x: Math.round(e.x), y: Math.round(e.y), width: Math.round(e.width), height: Math.round(e.height),
      ...(label ? { text: label } : {}),
      ...(e.strokeColor && e.strokeColor !== "#1e1e1e" ? { color: e.strokeColor } : {}),
      ...(e.backgroundColor && e.backgroundColor !== "transparent" ? { fill: e.backgroundColor } : {}),
      ...(e.startBinding ? { from: e.startBinding.elementId } : {}),
      ...(e.endBinding ? { to: e.endBinding.elementId } : {}),
      ...styleOf(e, bound),
      ...(e.groupIds?.length ? { group: e.groupIds.at(-1) } : {}),
    };
  });
}

const FIELDS = ["x", "y", "width", "height", "text", "color", "fill", "from", "to", "fillStyle", "strokeWidth", "strokeStyle", "roughness", "opacity", "edges", "arrowType", "points", "startArrowhead", "endArrowhead", "fontFamily", "fontSize", "textAlign", "group"];

export function changes(before, after) {
  const was = new Map(before.map((e) => [e.id, e]));
  const now = new Map(after.map((e) => [e.id, e]));
  const added = after.filter((e) => !was.has(e.id));
  const removed = before.filter((e) => !now.has(e.id)).map((e) => ({ id: e.id, type: e.type, ...(e.text ? { text: e.text } : {}) }));
  const changed = [];
  for (const e of after) {
    const old = was.get(e.id);
    if (!old) continue;
    const diff = {};
    for (const k of FIELDS) {
      const a = old[k], b = e[k];
      const moved = typeof a === "number" && typeof b === "number" ? Math.abs(a - b) >= 2 : JSON.stringify(a) !== JSON.stringify(b);
      if (moved) diff[k] = { was: a ?? null, now: b ?? null };
    }
    if (Object.keys(diff).length) changed.push({ id: e.id, type: e.type, ...(e.text ? { text: e.text } : {}), changes: diff });
  }
  return added.length || removed.length || changed.length ? { added, removed, changed } : null;
}
