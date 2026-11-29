// Loads the Excalidraw editor (mods/excalidraw/main.js) in node with the host stand-ins, and
// drives it the way a person does: pointer down, move, up, keys, typing.
import { registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { host, chain } from "./host.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const hostUrl = pathToFileURL(join(here, "host.mjs")).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "gpui-kit" || specifier === "gpui-base" || specifier === "herdr") return { url: hostUrl, shortCircuit: true };
    return next(specifier, context);
  },
});

globalThis.window ??= { paint_path: () => chain("paint") };
// Node has its own localStorage that warns without a backing file; Herdr gives each mod one.
const store = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() },
});

const { default: Excalidraw } = await import(pathToFileURL(join(here, "../../../mods/excalidraw/main.js")).href);

export { host };

function makeCx(pending) {
  const cx = {
    focus_handle: () => ({ focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    notify() {},
    new(Cls, p) { const v = new Cls(); v.init?.(p ?? {}, cx); return v; },
    spawn(fn) { const p = Promise.resolve().then(() => fn(cx)); pending.push(p); return p; },
    sleep: async () => {},
    stop_propagation() {},
    write_to_clipboard(t) { host.clipboard = t; },
    read_from_clipboard() { return host.clipboard; },
  };
  return cx;
}

/** A drawing on disk and an editor open on it, at zoom 1 with the scene origin at the view's corner. */
export async function openEditor(elements = [], { file = "/tmp/drawing.excalidraw" } = {}) {
  host.files.set(file, JSON.stringify({ type: "excalidraw", version: 2, source: "test", elements, appState: { viewBackgroundColor: "#ffffff" }, files: {} }));
  host.props = { file };
  localStorage.clear();
  const pending = [];
  const cx = makeCx(pending);
  const ed = new Excalidraw();
  ed.init(host.props, cx);
  await settle(pending);
  ed.scrollX = 0;
  ed.scrollY = 0;
  ed.size = { width: 1200, height: 800 };
  const keyMods = (m = {}) => ({ shift: false, control: false, alt: false, platform: false, ...m });
  const api = {
    ed,
    cx,
    settle: () => settle(pending),
    el: (id) => ed.scene.getElement(id),
    els: () => ed.elements(),
    down(x, y, { shift = false, alt = false, clicks = 1 } = {}) { ed.onDown({ local_position: { x, y }, modifiers: keyMods({ shift, alt }), click_count: clicks }, cx); return api; },
    move(x, y, { shift = false, alt = false } = {}) { ed.onMove({ local_position: { x, y }, modifiers: keyMods({ shift, alt }) }, cx); return api; },
    up() { ed.onUp(cx); return api; },
    drag(x1, y1, x2, y2, opts = {}) { api.down(x1, y1, opts); api.move((x1 + x2) / 2, (y1 + y2) / 2, opts); api.move(x2, y2, opts); api.up(); return api; },
    click(x, y, opts = {}) { api.down(x, y, opts); api.up(); return api; },
    key(keystroke, key = keystroke.split("-").pop(), m = {}) {
      const parts = keystroke.split("-");
      ed.onKey({ keystroke, key, modifiers: keyMods({ shift: parts.includes("shift"), control: parts.includes("ctrl"), platform: parts.includes("cmd"), alt: parts.includes("alt"), ...m }) }, cx);
      return api;
    },
    tool(t) { ed.setTool(t, cx); return api; },
    style(prop, value) { ed.applyStyle(prop, value, cx); return api; },
    type(text) { ed.editing.state.type(text, cx); return api; },
    endEdit() { ed.endEdit(cx, {}); return api; },
    render() { ed.render(cx); ed.renderLive(); ed.textEditor(); return api; },
    async saved() { await ed.save(cx); return JSON.parse(host.files.get(file)); },
  };
  return api;
}

// Lets spawned tasks run until they wait on something that never comes (the file watcher).
async function settle(pending) {
  for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r));
  pending.splice(0);
}

let seq = 0;
const common = () => ({ angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, seed: ++seq, version: 1, versionNonce: seq, isDeleted: false, groupIds: [], boundElements: [], locked: false });
export const rect = (id, x, y, width = 100, height = 60, extra = {}) => ({ ...common(), id, type: "rectangle", x, y, width, height, roundness: { type: 3 }, ...extra });
export const arrow = (id, x, y, points, extra = {}) => ({ ...common(), id, type: "arrow", x, y, width: 0, height: 0, points, startArrowhead: null, endArrowhead: "arrow", startBinding: null, endBinding: null, roundness: { type: 2 }, ...extra });
