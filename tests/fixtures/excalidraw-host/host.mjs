// Stand-ins for the modules Herdr gives a mod (gpui-kit, gpui-base, herdr), so the Excalidraw
// editor (mods/excalidraw/main.js) runs in node: elements are built by chaining any method,
// files live in `host.files`, and pointer and key events are plain objects.

export const host = (globalThis.__excalidrawHost ??= {
  files: new Map(),
  clipboard: null,
  notes: [],
  settings: { zoom: 1 },
  props: {},
});

/** Anything called on it, with any arguments, returns another one: a layout description. */
export function chain(label = "el") {
  const fn = function () {};
  const proxy = new Proxy(fn, {
    get(_t, key) {
      if (key === Symbol.toPrimitive) return () => label;
      if (key === "then") return undefined;
      return () => proxy;
    },
    apply() {
      return proxy;
    },
  });
  return proxy;
}

export class View {}
export const div = () => chain("div");
export const image = () => chain("image");
export const svg = () => chain("svg");
export const PathBuilder = { fill: () => chain("path"), stroke: () => chain("path") };

export const h_flex = () => chain("h_flex");
export const v_flex = () => chain("v_flex");
export const Input = { new: () => chain("input") };
export const Textarea = { new: () => chain("textarea") };

class State {
  constructor(opts = {}) {
    this.text = opts.value ?? "";
    this.handlers = {};
    this.focused = false;
    this.released = false;
  }
  value() { return this.text; }
  set_value(v) { this.text = v; }
  on(event, handler) { (this.handlers[event] ??= []).push(handler); return true; }
  emit(event, cx) { for (const h of this.handlers[event] ?? []) h({}, cx); }
  /** Typing: the new text, then a change event, as the textarea does. */
  type(text, cx) { this.text = text; this.emit("change", cx); }
  set_selected_range() {}
  set_soft_wrap(w) { this.softWrap = w; }
  set_auto_grow() {}
  set_rows() {}
  focus() { this.focused = true; }
  release() { this.released = true; return true; }
}
export const TextareaState = { new: (o) => new State(o) };
export const InputState = { new: (o) => new State(o) };

export const props = () => host.props;
export const settings = () => host.settings;
export const theme = () => ({});
export const readTextFile = async (p) => (host.files.has(p) ? host.files.get(p) : null);
export const writeTextFile = async (p, text) => { host.files.set(p, text); };
export const watchFolder = () => new Promise(() => {});
export const notify = (n) => { host.notes.push(n); };
export const home = () => "/home/test";
export const appHome = () => "/home/test/.config/herdr-app";
export const run = () => {};
export const focused = () => null;
export const panes = () => [];
export const spaces = () => [];
export const closeOverlay = () => {};
export const exec = async () => ({ code: 1, stdout: "", stderr: "" });
export const pickFolder = async () => null;
