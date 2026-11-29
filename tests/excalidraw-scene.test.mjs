import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { draw, textSize, blankDocument } from "../mods/excalidraw/mcp/scene.mjs";
import { lineWidth } from "../mods/excalidraw/mcp/metrics.mjs";

const mod = join(dirname(fileURLToPath(import.meta.url)), "../mods/excalidraw");

test("lineWidth is Excalifont's, not a flat 0.6 em per character", () => {
  // Measured on fonts/Excalifont-Regular.ttf.
  assert.ok(Math.abs(lineWidth("Herdr (fenêtre)", 18) - 133) < 1);
  assert.ok(Math.abs(lineWidth("terminal 1 : claude", 18) - 155) < 1);
  assert.ok(lineWidth("iiiiiiii", 20) < lineWidth("WWWWWWWW", 20) / 2, "narrow and wide letters differ");
  assert.equal(lineWidth("", 20), 0);
});

test("a glyph Excalifont lacks, or a wide one, is not measured as zero", () => {
  assert.ok(lineWidth("→", 20) >= 0.6 * 20);
  assert.equal(lineWidth("日", 20), 20);
});

test("textSize takes the widest line and counts every line's height", () => {
  const { width, height } = textSize("ab\nabcdef\nabc", 20);
  assert.equal(width, Math.ceil(lineWidth("abcdef", 20)));
  assert.equal(height, 3 * 25);
});

test("a label is centred in its shape and fits inside it", () => {
  const { elements } = draw(blankDocument().elements, [
    { id: "a", type: "rectangle", x: 400, y: 900, width: 210, height: 50, text: "Herdr (fenêtre)", fontSize: 18 },
    { id: "b", type: "ellipse", x: 20, y: 30, text: "two\nlines" },
  ]);
  for (const id of ["a", "b"]) {
    const shape = elements.find((e) => e.id === id);
    const label = elements.find((e) => e.containerId === id);
    assert.ok(label, `${id} has a label`);
    assert.equal(label.x + label.width / 2, shape.x + shape.width / 2);
    assert.equal(label.y + label.height / 2, shape.y + shape.height / 2);
    assert.ok(label.width <= shape.width && label.height <= shape.height);
    assert.equal(label.textAlign, "center");
    assert.equal(label.verticalAlign, "middle");
  }
});

test("a shape sized from its label is no wider than the text needs", () => {
  const text = "terminal 1 : claude";
  const { elements } = draw([], [{ id: "t", type: "rectangle", x: 0, y: 0, text, fontSize: 18 }]);
  const shape = elements.find((e) => e.id === "t");
  assert.equal(shape.width, Math.max(160, Math.ceil(lineWidth(text, 18)) + 40));
});

test("paths are drawn at the canvas zoom only: Herdr zooms a path's lengths itself", () => {
  const src = readFileSync(join(mod, "main.js"), "utf8");
  assert.match(src, /pathScale\(\) \{\s*return this\.vz;\s*\}/);
  // The scale handed to buildLayers (the paths) must not carry Herdr's zoom, or shapes end up
  // zoom times larger than the text on them.
  const body = (name) => src.slice(src.indexOf(`  ${name}(`), src.indexOf("\n  }\n", src.indexOf(`  ${name}(`)));
  for (const fn of ["rebuild", "renderLive"]) {
    assert.match(body(fn), /this\.pathScale\(\)/, `${fn} draws with pathScale()`);
    assert.doesNotMatch(body(fn), /this\.scale\(\)/, `${fn} does not use the pointer scale for paths`);
  }
});

test("export: the shapes, arrows and labels as SVG, a label on an arrow over a plate", async () => {
  const { toSvg } = await import("../mods/excalidraw/mcp/svg.mjs");
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  const doc = S.blankDocument();
  const r = S.draw([], [{ type: "rectangle", id: "a", x: 0, y: 0, text: "A <b>" }, { type: "diamond", id: "b", x: 300, y: 0, text: "B" },
    { type: "arrow", from: "a", to: "b", text: "yes", dashed: true }]);
  doc.elements = r.elements ?? r;
  const svg = toSvg(doc);
  assert.match(svg, /<rect [^>]*rx=/);
  assert.match(svg, /<path d="M[^"]* Q/, "a round diamond");
  assert.match(svg, /stroke-dasharray/);
  assert.match(svg, /A &lt;b&gt;/);
  assert.equal((svg.match(/<polyline /g) ?? []).length, 2);
  assert.ok(svg.indexOf('fill="#ffffff"/><text') > 0);
});

test("draw takes every style of excalidraw.com's panel", async () => {
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  const { elements } = S.draw([], [
    { type: "rectangle", id: "a", x: 0, y: 0, fill: "#a5d8ff", fillStyle: "cross-hatch", strokeWidth: 4, strokeStyle: "dotted", roughness: 0, opacity: 60, edges: "sharp", text: "A", fontFamily: "code" },
    { type: "rectangle", id: "b", x: 400, y: 0 },
    { type: "arrow", id: "ab", from: "a", to: "b", startArrowhead: "triangle", endArrowhead: "none", arrowType: "sharp" },
    { type: "line", id: "l", points: [[0, 300], [100, 350], [200, 300]] },
  ]);
  const a = elements.find((e) => e.id === "a"), ab = elements.find((e) => e.id === "ab"), l = elements.find((e) => e.id === "l");
  assert.deepEqual([a.fillStyle, a.strokeWidth, a.strokeStyle, a.roughness, a.opacity, a.roundness], ["cross-hatch", 4, "dotted", 0, 60, null]);
  assert.equal(elements.find((e) => e.containerId === "a").fontFamily, 8);
  assert.deepEqual([ab.startArrowhead, ab.endArrowhead, ab.roundness], ["triangle", null, null]);
  assert.deepEqual(l.points, [[0, 0], [100, 50], [200, 0]]);
  assert.deepEqual([l.x, l.y], [0, 300]);
  assert.throws(() => S.draw([], [{ type: "arrow", startArrowhead: "spear" }]), /startArrowhead must be one of/);
});

test("update_shape restyles, turns heads around, bends and rewires an arrow", async () => {
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  let { elements } = S.draw([], [
    { type: "rectangle", id: "a", x: 0, y: 0 }, { type: "rectangle", id: "b", x: 400, y: 0 }, { type: "rectangle", id: "c", x: 400, y: 300 },
    { type: "arrow", id: "ab", from: "a", to: "b", text: "calls" },
  ]);
  S.update(elements, "ab", { startArrowhead: "arrow", endArrowhead: "none", strokeStyle: "dashed", to: "c" });
  const ab = elements.find((e) => e.id === "ab");
  assert.deepEqual([ab.startArrowhead, ab.endArrowhead, ab.strokeStyle, ab.endBinding.elementId], ["arrow", null, "dashed", "c"]);
  assert.ok(!elements.find((e) => e.id === "b").boundElements.some((x) => x.id === "ab"), "b forgets it");
  assert.ok(elements.find((e) => e.id === "c").boundElements.some((x) => x.id === "ab"), "c knows it");
  const end = [ab.x + ab.points.at(-1)[0], ab.y + ab.points.at(-1)[1]];
  assert.ok(end[1] >= 290 && end[1] <= 300, `the end sits on c's edge: ${end}`);
  S.update(elements, "ab", { points: [[100, 30], [250, 200], [450, 300]] });
  assert.equal(ab.points.length, 3, "a bend");
  S.update(elements, "ab", { arrowType: "elbow" });
  assert.ok(ab.elbowed && ab.startBinding.fixedPoint && ab.endBinding.fixedPoint);
  assert.ok(ab.points.every((p, i) => i === 0 || p[0] === ab.points[i - 1][0] || p[1] === ab.points[i - 1][1]), "right angles");
  const label = elements.find((e) => e.containerId === "ab");
  S.update(elements, "c", { x: 600 });
  assert.ok(ab.x + ab.points.at(-1)[0] >= 600 - 10, "the elbow arrow follows c");
  assert.ok(label.x > 200, "its label follows its middle");
  S.update(elements, "ab", { to: null });
  assert.equal(ab.endBinding, null);
});

test("read_canvas names the styles the person changed, as draw takes them", async () => {
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  const { elements } = S.draw([], [{ type: "rectangle", id: "a", x: 0, y: 0, text: "A" }, { type: "rectangle", id: "b", x: 300, y: 0 }, { type: "arrow", id: "ab", from: "a", to: "b" }]);
  const before = S.summarize(elements);
  assert.deepEqual(Object.keys(before.find((e) => e.id === "ab")).sort(), ["from", "height", "id", "to", "type", "width", "x", "y"], "defaults are not listed");
  const ab = elements.find((e) => e.id === "ab");
  Object.assign(ab, { startArrowhead: "arrow", endArrowhead: null, elbowed: true, roundness: null });
  const a = elements.find((e) => e.id === "a");
  Object.assign(a, { backgroundColor: "#ffc9c9", fillStyle: "hachure", strokeStyle: "dashed", roughness: 2 });
  const diff = S.changes(before, S.summarize(elements));
  const of = (id) => diff.changed.find((c) => c.id === id).changes;
  assert.deepEqual(of("ab").startArrowhead, { was: null, now: "arrow" });
  assert.deepEqual(of("ab").endArrowhead, { was: null, now: "none" });
  assert.deepEqual(of("ab").arrowType, { was: null, now: "elbow" });
  assert.deepEqual(Object.keys(of("a")).sort(), ["fill", "fillStyle", "roughness", "strokeStyle"]);
});

test("export draws every arrowhead kind, hachure fills and opacity", async () => {
  const { toSvg } = await import("../mods/excalidraw/mcp/svg.mjs");
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  const doc = S.blankDocument();
  doc.elements = S.draw([], [
    { type: "rectangle", id: "a", x: 0, y: 0, fill: "#ffc9c9", fillStyle: "hachure", opacity: 50 },
    { type: "arrow", x: 0, y: 200, x2: 200, y2: 200, startArrowhead: "triangle_outline", endArrowhead: "circle" },
    { type: "arrow", x: 0, y: 300, x2: 200, y2: 300, startArrowhead: "bar", endArrowhead: "diamond" },
  ]).elements;
  const svg = toSvg(doc);
  assert.match(svg, /<pattern id="fill-hachure-ffc9c9"/);
  assert.match(svg, /fill="url\(#fill-hachure-ffc9c9\)"/);
  assert.match(svg, /<g opacity="0.5">/);
  assert.match(svg, /<circle /);
  assert.equal((svg.match(/<polygon /g) ?? []).length, 2, "the outlined triangle and the diamond");
});

test("what the MCP draws opens in the editor, and the editor's changes read back", async () => {
  const S = await import("../mods/excalidraw/mcp/scene.mjs");
  const { openEditor } = await import("./fixtures/excalidraw-host/editor.mjs");
  const { elements } = S.draw([], [
    { type: "rectangle", id: "a", x: 0, y: 0, text: "api" }, { type: "rectangle", id: "b", x: 400, y: 200, text: "db" },
    { type: "arrow", id: "ab", from: "a", to: "b", arrowType: "elbow", startArrowhead: "circle", text: "reads" },
  ]);
  const t = await openEditor(elements);
  t.ed.selected = new Set(["b"]);
  t.key("down", "down", { shift: true });
  const ab = t.el("ab");
  assert.ok(ab.elbowed && ab.endBinding?.elementId === "b", "still an elbow bound to b after the editor moves b");
  assert.ok(ab.points.every((p, i) => i === 0 || Math.abs(p[0] - ab.points[i - 1][0]) < 0.01 || Math.abs(p[1] - ab.points[i - 1][1]) < 0.01));
  t.ed.selected = new Set(["ab"]);
  t.style("swapArrowheads", true);
  const saved = await t.saved();
  const read = S.summarize(saved.elements).find((e) => e.id === "ab");
  assert.equal(read.endArrowhead, "circle");
  assert.equal(read.arrowType, "elbow");
  assert.equal(read.text, "reads");
});
