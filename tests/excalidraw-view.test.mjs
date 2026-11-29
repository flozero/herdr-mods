import test from "node:test";
import assert from "node:assert/strict";
import { draw, blankDocument } from "../mods/excalidraw/mcp/scene.mjs";
import { viewFiles, boundsOf, planView, outside } from "../mods/excalidraw/mcp/view.mjs";

const { elements } = draw(blankDocument().elements, [
  { id: "api", type: "rectangle", x: 100, y: 100, width: 160, height: 80, text: "API" },
  { id: "db", type: "ellipse", x: 500, y: 300, width: 160, height: 80 },
  { id: "a", type: "arrow", from: "api", to: "db" },
]);
const view = { x: 0, y: 0, width: 1000, height: 800, zoom: 1 };

test("the view files are hidden next to the drawing", () => {
  assert.deepEqual(viewFiles("/h/.herdr/drawings/p/sketch.excalidraw"), {
    state: "/h/.herdr/drawings/p/.sketch.excalidraw.view.json",
    request: "/h/.herdr/drawings/p/.sketch.excalidraw.view-request.json",
  });
});

test("boundsOf covers the shapes asked for, or all of them", () => {
  assert.deepEqual(boundsOf(elements, ["db"]), [500, 300, 660, 380]);
  assert.deepEqual(boundsOf(elements, null), [100, 100, 660, 380]);
  assert.throws(() => boundsOf(elements, ["nope"]), /no shape nope/);
});

test("fit sends the box, and a zoom only when given", () => {
  assert.deepEqual(planView(view, { fit: "all" }, elements), { fit: [100, 100, 660, 380] });
  assert.deepEqual(planView(view, { fit: ["api"], zoom: 2 }, elements), { fit: [100, 100, 260, 180], zoom: 2 });
  assert.throws(() => planView(view, { fit: "all" }, []), /empty/);
});

test("zoomBy and pan move from what is in view now", () => {
  assert.deepEqual(planView(view, { zoomBy: 0.5 }, elements), { center: [500, 400], zoom: 0.5 });
  assert.deepEqual(planView({ ...view, zoom: 2 }, { panX: 300, panY: -100 }, elements), { center: [800, 300], zoom: 2 });
  assert.deepEqual(planView(view, { x: 10, y: 20, zoom: 99 }, elements), { center: [10, 20], zoom: 30 });
  assert.deepEqual(planView(null, {}, elements), { center: [400, 300], zoom: 1 });
  assert.throws(() => planView(view, { zoom: 0 }, elements), /above 0/);
});

test("outside tells a box out of view", () => {
  assert.equal(outside(view, [100, 100, 260, 180]), false);
  assert.equal(outside(view, [900, 700, 1060, 780]), true);
  assert.equal(outside(null, [0, 0, 1, 1]), false);
});
