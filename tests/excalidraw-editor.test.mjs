// The Excalidraw editor (mods/excalidraw/main.js) driven like a person does on excalidraw.com:
// pointer down, move, up, keys, the style panel, typing.
import test from "node:test";
import assert from "node:assert/strict";
import { openEditor, rect, arrow } from "./fixtures/excalidraw-host/editor.mjs";

const paths = (t) => t.ed.layers.flatMap((l) => l.draw).filter((d) => d.kind === "path").map((d) => d.color);
const near = (a, b, eps = 1.5) => Math.abs(a - b) <= eps;

test("a style change on a selected shape redraws it (fill, fill style, border)", async () => {
  const t = await openEditor([rect("a", 0, 0)]);
  t.click(50, 2);
  assert.deepEqual([...t.ed.selected], ["a"]);
  t.style("backgroundColor", "#a5d8ff").style("fillStyle", "solid");
  assert.ok(paths(t).includes("#a5d8ff"), "the new background is drawn");
  t.style("strokeColor", "#e03131");
  assert.ok(paths(t).includes("#e03131"), "the new stroke is drawn");
  assert.ok(!paths(t).includes("#1e1e1e"), "the old stroke is gone");
  const before = t.ed.layers.flatMap((l) => l.draw).length;
  t.style("strokeStyle", "dashed").style("strokeWidth", 4);
  assert.equal(t.el("a").strokeStyle, "dashed");
  assert.ok(t.ed.layers.flatMap((l) => l.draw).length >= before);
});

test("an arrow drawn from one shape to another binds to both, and its ends can be dragged elsewhere", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 300, 0), rect("c", 300, 200)]);
  t.tool("arrow").drag(110, 30, 290, 30);
  const ar = t.els().find((e) => e.type === "arrow");
  assert.equal(ar.startBinding?.elementId, "a");
  assert.equal(ar.endBinding?.elementId, "b");
  assert.equal(t.ed.tool, "selection");
  assert.deepEqual([...t.ed.selected], [ar.id]);

  const end = ar.points.at(-1);
  t.drag(ar.x + end[0], ar.y + end[1], 350, 230);
  assert.equal(ar.endBinding?.elementId, "c", "dropped on c, bound to c");
  assert.ok(!(t.el("b").boundElements ?? []).some((b) => b.id === ar.id), "b forgets the arrow");

  const end2 = ar.points.at(-1);
  t.drag(ar.x + end2[0], ar.y + end2[1], 700, 500);
  assert.equal(ar.endBinding, null, "dropped on nothing, unbound");
});

test("dragging the middle of a segment bends it with a new point", async () => {
  const t = await openEditor([arrow("ar", 0, 0, [[0, 0], [200, 0]])]);
  t.click(100, 0);
  t.drag(100, 0, 100, 80);
  assert.equal(t.el("ar").points.length, 3);
  assert.ok(near(t.el("ar").y + t.el("ar").points[1][1], 80));
});

test("clicks with the line tool lay out several points; Enter ends it", async () => {
  const t = await openEditor([]);
  t.tool("line").click(0, 0);
  assert.ok(t.ed.multi, "a click without a drag starts a line of points");
  t.move(100, 0).click(100, 0).move(100, 100).click(100, 100).move(200, 100);
  t.key("enter");
  const line = t.els().find((e) => e.type === "line");
  assert.equal(line.points.length, 3);
  assert.deepEqual(line.points.map(([x, y]) => [Math.round(x), Math.round(y)]), [[0, 0], [100, 0], [100, 100]]);
  assert.equal(t.ed.multi, null);
});

test("a double-click ends a line of points, and an arrow ends where it lands on a shape", async () => {
  const t = await openEditor([rect("b", 300, 0)]);
  t.tool("arrow").click(0, 30).move(150, 30).click(150, 30).move(320, 30);
  t.down(320, 30).up();
  const ar = t.els().find((e) => e.type === "arrow");
  assert.equal(t.ed.multi, null);
  assert.equal(ar.endBinding?.elementId, "b");
});

test("Shift snaps a line to 15° steps while drawing it", async () => {
  const t = await openEditor([]);
  t.tool("line").drag(0, 0, 200, 9, { shift: true });
  const line = t.els().find((e) => e.type === "line");
  assert.ok(near(line.points[1][1], 0, 0.01), "flat");
});

test("Alt-drag leaves the shape and drags a copy", async () => {
  const t = await openEditor([rect("a", 0, 0)]);
  t.drag(50, 2, 250, 2, { alt: true });
  const rects = t.els().filter((e) => e.type === "rectangle");
  assert.equal(rects.length, 2);
  assert.equal(t.el("a").x, 0, "the original stays");
  assert.ok(rects.some((r) => r.id !== "a" && near(r.x, 200)), "the copy moved");
});

test("Ctrl+G groups: a click selects the whole group; Ctrl+Shift+G ungroups", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 200, 0)]);
  t.key("ctrl-a").key("ctrl-g", "g");
  assert.ok(t.el("a").groupIds.length === 1 && t.el("a").groupIds[0] === t.el("b").groupIds[0]);
  t.key("escape").click(50, 2);
  assert.deepEqual([...t.ed.selected].sort(), ["a", "b"]);
  t.key("ctrl-shift-g", "g");
  assert.equal(t.el("a").groupIds.length, 0);
});

test("layers: to front, to back, forward, backward", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 20, 20), rect("c", 40, 40)]);
  const order = () => t.els().map((e) => e.id).join("");
  t.ed.selected = new Set(["a"]);
  t.key("ctrl-shift-]", "]");
  assert.equal(order(), "bca");
  t.key("ctrl-[", "[");
  assert.equal(order(), "bac");
  t.key("ctrl-shift-[", "[");
  assert.equal(order(), "abc");
  t.key("ctrl-]", "]");
  assert.equal(order(), "bac");
  const saved = await t.saved();
  assert.equal(saved.elements.map((e) => e.id).join(""), "bac", "the file keeps the order");
  const idx = saved.elements.map((e) => e.index);
  assert.deepEqual([...idx].sort(), idx, "fractional indices follow it");
});

test("align and distribute", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 150, 40), rect("c", 400, 90)]);
  t.key("ctrl-a");
  t.ed.align("left", t.cx);
  assert.deepEqual(["a", "b", "c"].map((id) => t.el(id).x), [0, 0, 0]);
  t.ed.align("vdist", t.cx);
  const ys = ["a", "b", "c"].map((id) => t.el(id).y);
  assert.ok(near(ys[1] - (ys[0] + 60), ys[2] - (ys[1] + 60), 0.01), "equal gaps");
});

test("Shift+H mirrors an arrow, so it points the other way", async () => {
  const t = await openEditor([arrow("ar", 0, 0, [[0, 0], [200, 0]])]);
  t.ed.selected = new Set(["ar"]);
  t.key("shift-h", "h");
  const ar = t.el("ar");
  assert.ok(near(ar.x, 200) && near(ar.points[1][0], -200));
  assert.equal(t.ed.tool, "selection", "not the hand tool");
});

test("arrowheads on either end, swapped, kept for the next arrow", async () => {
  const t = await openEditor([arrow("ar", 0, 0, [[0, 0], [200, 0]])]);
  t.ed.selected = new Set(["ar"]);
  t.style("startArrowhead", "triangle").style("endArrowhead", "circle_outline");
  assert.equal(t.el("ar").startArrowhead, "triangle");
  t.style("swapArrowheads", true);
  assert.equal(t.el("ar").startArrowhead, "circle_outline");
  assert.equal(t.el("ar").endArrowhead, "triangle");
  t.key("escape").tool("arrow").drag(0, 200, 200, 200);
  const next = t.els().find((e) => e.type === "arrow" && e.id !== "ar");
  assert.equal(next.endArrowhead, "circle_outline", "the last choice is the default");
});

test("an elbow arrow drawn with the elbow type binds and is routed in right angles", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 300, 200)]);
  t.style("arrowType", "elbow");
  t.tool("arrow").drag(110, 30, 290, 230);
  const ar = t.els().find((e) => e.type === "arrow");
  assert.ok(ar.elbowed);
  assert.equal(ar.startBinding?.elementId, "a");
  assert.equal(ar.endBinding?.elementId, "b");
  assert.ok(ar.points.every((p, i) => i === 0 || p[0] === ar.points[i - 1][0] || p[1] === ar.points[i - 1][1]));
});

test("an elbow arrow is routed in right angles and follows its shapes", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 300, 200)]);
  t.tool("arrow").drag(110, 30, 290, 230);
  const ar = t.els().find((e) => e.type === "arrow");
  t.style("arrowType", "elbow");
  assert.ok(ar.elbowed);
  const right = ar.points.every((p, i) => i === 0 || p[0] === ar.points[i - 1][0] || p[1] === ar.points[i - 1][1]);
  assert.ok(right, `segments are horizontal or vertical: ${JSON.stringify(ar.points)}`);
  assert.ok(ar.startBinding?.fixedPoint && ar.endBinding?.fixedPoint, "elbow bindings hold their point on the shape");
  const endY = () => ar.y + ar.points.at(-1)[1];
  const y0 = endY();
  t.ed.selected = new Set(["b"]);
  t.key("down", "down", { shift: true });
  assert.ok(near(endY() - y0, 10, 0.01), "the end follows b down");
  assert.equal(ar.endBinding?.elementId, "b");
  t.ed.selected = new Set([ar.id]);
  t.style("arrowType", "round");
  assert.ok(!ar.elbowed && ar.points.length === 2);
});

test("text grows as it is typed; a label grows its shape", async () => {
  const t = await openEditor([rect("a", 0, 0, 80, 40)]);
  t.tool("text").click(300, 300);
  t.type("Hi");
  const id = t.ed.editing.id;
  const w1 = t.el(id).width;
  t.type("Hi there, a longer line");
  assert.ok(t.el(id).width > w1 * 3, "the text element is as wide as what is typed");
  t.render();
  t.endEdit();
  assert.equal(t.el(id).text, "Hi there, a longer line");

  t.click(40, 2, { clicks: 2 });
  assert.ok(t.ed.editing, "double-click in a shape labels it");
  t.type("a label far longer than the box is wide");
  t.endEdit();
  const label = t.els().find((e) => e.containerId === "a");
  assert.ok(t.el("a").width >= 80 && t.el("a").height > 40, "the shape grew to hold its label");
  assert.ok(label.y >= t.el("a").y && label.y + label.height <= t.el("a").y + t.el("a").height + 0.5, "the label is inside");
});

test("a double-click on an arrow labels it, and the label rides along when a shape moves", async () => {
  const t = await openEditor([rect("a", 0, 0), rect("b", 300, 0)]);
  t.tool("arrow").drag(110, 30, 290, 30);
  const ar = t.els().find((e) => e.type === "arrow");
  t.click(200, 30, { clicks: 2 });
  t.type("calls").endEdit();
  const label = t.els().find((e) => e.containerId === ar.id);
  assert.ok(label, "the arrow has a label");
  const x0 = label.x;
  t.ed.selected = new Set(["b"]);
  t.key("right", "right", { shift: true });
  t.key("right", "right", { shift: true });
  assert.ok(label.x > x0, "the label moved with the arrow's middle");
});

test("font family, alignment and opacity reach the text", async () => {
  const t = await openEditor([]);
  t.tool("text").click(0, 0);
  t.type("code");
  t.endEdit();
  const el = t.els().find((e) => e.type === "text");
  const w = el.width;
  t.style("fontFamily", 8);
  assert.equal(el.fontFamily, 8);
  assert.notEqual(el.width, w, "remeasured in the new font");
  t.style("textAlign", "center").style("opacity", 40);
  assert.equal(el.textAlign, "center");
  assert.equal(el.opacity, 40);
  t.key("escape").tool("text").click(0, 200);
  t.type("next").endEdit();
  const next = t.els().find((e) => e.type === "text" && e.id !== el.id);
  assert.equal(next.fontFamily, 8, "the next text keeps the font");
});

test("Q keeps the tool after drawing", async () => {
  const t = await openEditor([]);
  t.key("q").tool("rectangle").drag(0, 0, 100, 100).drag(200, 0, 300, 100);
  assert.equal(t.ed.tool, "rectangle");
  assert.equal(t.els().length, 2);
});

test("the editor draws every panel and handle without throwing", async () => {
  const t = await openEditor([rect("a", 0, 0, 100, 60, { backgroundColor: "#ffc9c9" }), rect("b", 300, 0), arrow("ar", 110, 30, [[0, 0], [180, 0]])]);
  for (const sel of [["a"], ["ar"], ["a", "b"], ["a", "b", "ar"]]) {
    t.ed.selected = new Set(sel);
    t.render();
  }
  t.ed.moreColors = "strokeColor";
  t.render();
  for (const tool of ["rectangle", "arrow", "line", "text", "freedraw"]) t.tool(tool).render();
  t.tool("selection").move(150, 30);
  assert.ok(["move", "pointer", null].includes(t.ed.hoverCursor));
});
