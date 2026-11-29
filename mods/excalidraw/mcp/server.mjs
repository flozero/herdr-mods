#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { execFile } from "node:child_process";
import { blankDocument, draw, update, remove, clear, summarize, changes } from "./scene.mjs";
import { projectOf, drawingPath } from "./where.mjs";
import { toSvg } from "./svg.mjs";
import { viewFiles, planView, boundsOf, outside, describeView } from "./view.mjs";

const INSTRUCTIONS = `A live Excalidraw canvas in Herdr, beside this terminal. open_canvas first: it shows the drawing next to you and the person sees every change as you make it. A named drawing is kept in ~/.herdr/drawings/<project>/, the project being this repository (its worktrees share it) or the current folder.
Coordinates are pixels, x to the right and y down. Shapes default to 160x80; leave about 80px between shapes and lay them out on a grid.
Give shapes short readable ids ("api", "db") so arrows can join them with from/to; an arrow follows its shapes when they move.
Every option of excalidraw.com's style panel is there: fillStyle, strokeWidth, strokeStyle, roughness, opacity, edges, arrowType (elbow for right-angled arrows), startArrowhead and endArrowhead (a two-way arrow has both), fontFamily, fontSize, textAlign; points bends an arrow or line.
The person draws too and their edits are saved to the same file: read_canvas gives the whole drawing and what the person changed since you last read or drew (added, removed, moved, resized, relabeled, recolored, rewired). Call it before changing a drawing the person may have touched, and when they say they changed something.
set_view moves what the person sees: fit shapes (or "all"), center on a point, zoom in or out, pan. read_canvas says what is in view; draw tells you when what you drew is out of it.`;

let current = null;
let seen = [];

const look = async () => summarize((await readDoc(current)).elements ?? []);

const HEADS = ["none", "arrow", "triangle", "triangle_outline", "circle", "circle_outline", "diamond", "diamond_outline", "bar"];

// The style panel of excalidraw.com, for draw and update_shape alike.
const styleProps = {
  color: { type: "string", description: "Stroke color (and the label's), e.g. #1e1e1e, #e03131, #2f9e44, #1971c2, #f08c00" },
  fill: { type: "string", description: "Background color, e.g. #a5d8ff, #b2f2bb, #ffec99, #ffc9c9; \"transparent\" for none" },
  fillStyle: { type: "string", enum: ["solid", "hachure", "cross-hatch"], description: "How the background is painted (default solid)" },
  strokeWidth: { type: "number", description: "1 thin, 2 bold (default), 4 extra bold" },
  strokeStyle: { type: "string", enum: ["solid", "dashed", "dotted"] },
  dashed: { type: "boolean", description: "Same as strokeStyle dashed" },
  roughness: { type: "number", enum: [0, 1, 2], description: "Sloppiness: 0 architect (clean), 1 artist (default), 2 cartoonist" },
  opacity: { type: "number", description: "0 to 100 (default 100)" },
  edges: { type: "string", enum: ["round", "sharp"], description: "Rectangle or diamond corners (default round)" },
  arrowType: { type: "string", enum: ["round", "sharp", "elbow"], description: "Arrow or line: curved through its bends (default), straight segments, or elbow (arrows only: right angles, routed between from and to)" },
  startArrowhead: { type: "string", enum: HEADS, description: "Arrow: the head at its start (default none)" },
  endArrowhead: { type: "string", enum: HEADS, description: "Arrow: the head at its end (default arrow)" },
  fontFamily: { type: "string", enum: ["hand-drawn", "normal", "code"], description: "Text or label font (default hand-drawn)" },
  fontSize: { type: "number", description: "Text or label size: 16 S, 20 M (default), 28 L, 36 XL" },
  textAlign: { type: "string", enum: ["left", "center", "right"], description: "A text element's alignment" },
  points: { type: "array", items: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 },
    description: "Arrow or line: its points [[x, y], ...] in canvas coordinates, to bend it; with from/to the first and last are moved onto those shapes' edges" },
};

const shapeSchema = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["rectangle", "ellipse", "diamond", "text", "arrow", "line"] },
    id: { type: "string", description: "Your id for it, to join arrows or update it later" },
    x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, height: { type: "number" },
    text: { type: "string", description: "Label inside a shape or on an arrow, or the text of a text element (\\n for new lines)" },
    from: { type: "string", description: "Arrow or line: id of the shape it starts from" },
    to: { type: "string", description: "Arrow or line: id of the shape it ends at" },
    x2: { type: "number", description: "Arrow or line without from/to: end x" },
    y2: { type: "number", description: "Arrow or line without from/to: end y" },
    ...styleProps,
  },
  required: ["type"],
};

const TOOLS = [
  { name: "open_canvas", description: "Open a drawing beside this terminal in Herdr, creating it if needed. Later calls draw in it.",
    inputSchema: { type: "object", properties: {
      name: { type: "string", description: "A name for the drawing, kept in ~/.herdr/drawings/<project>/" },
      path: { type: "string", description: "Or the path of a .excalidraw file (absolute, or relative to the working directory)" },
    } } },
  { name: "read_canvas", description: "What is on the canvas now (one entry per shape: id, position, size, text, colors, arrow ends, and any style that isn't the default, named as draw takes it) and what the person changed since you last read or drew.",
    inputSchema: { type: "object", properties: {} } },
  { name: "draw", description: "Add shapes, text and arrows. Shapes come first in the list, then the arrows that join them.",
    inputSchema: { type: "object", properties: { shapes: { type: "array", items: shapeSchema } }, required: ["shapes"] } },
  { name: "update_shape", description: "Change one shape, text, arrow or line: move, resize, relabel, restyle (any style draw takes), bend an arrow (points), rewire its ends (from/to), turn its heads around. Its label and the arrows joined to it follow.",
    inputSchema: { type: "object", properties: {
      id: { type: "string" }, x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, height: { type: "number" },
      text: { type: "string", description: "The label (added if the shape has none) or the text" },
      from: { type: ["string", "null"], description: "Arrow or line: the shape its start joins; null frees it" },
      to: { type: ["string", "null"], description: "Arrow or line: the shape its end joins; null frees it" },
      ...styleProps,
    }, required: ["id"] } },
  { name: "delete_shapes", description: "Delete shapes by id, with their labels and the arrows bound to them.",
    inputSchema: { type: "object", properties: { ids: { type: "array", items: { type: "string" } } }, required: ["ids"] } },
  { name: "clear_canvas", description: "Delete everything on the canvas (undo in the canvas brings it back).",
    inputSchema: { type: "object", properties: {} } },
  { name: "set_view", description: "Move what the person sees of the canvas: fit some shapes or the whole drawing, center on a point, zoom in or out, pan. Answers the part of the drawing now in view (x, y, width, height in canvas coordinates, and zoom).",
    inputSchema: { type: "object", properties: {
      fit: { anyOf: [{ type: "string", enum: ["all"] }, { type: "array", items: { type: "string" } }],
        description: "\"all\" or shape ids: center them and zoom so they fit (at most 100%, or at zoom if given)" },
      x: { type: "number", description: "Center the view on this canvas x" },
      y: { type: "number", description: "Center the view on this canvas y" },
      zoom: { type: "number", description: "Zoom level: 1 is 100%, 0.5 zooms out to 50%, 2 in to 200% (0.1 to 30)" },
      zoomBy: { type: "number", description: "Zoom relative to now: 2 zooms in twice, 0.5 out by half" },
      panX: { type: "number", description: "Move the view right by this many canvas pixels (negative: left)" },
      panY: { type: "number", description: "Move the view down by this many canvas pixels (negative: up)" },
    } } },
  { name: "export_png", description: "Save the open drawing as a PNG (plain strokes, not hand-drawn) next to its .excalidraw file, or at `path`. Answers the PNG's path: Read it to look at it, attach it to a merge request.",
    inputSchema: { type: "object", properties: {
      path: { type: "string", description: "Where to write the PNG (absolute, or relative to the working directory); default: the drawing's path with .png" },
      scale: { type: "number", description: "Pixel density, default 2" },
    } } },
];

const run = (cmd, args) => new Promise((resolve, reject) => {
  execFile(cmd, args, { maxBuffer: 8 * 1024 * 1024 }, (e, stdout, stderr) => (e ? reject(new Error(String(stderr || e.message).trim())) : resolve(stdout)));
});

async function readDoc(file) {
  try { return JSON.parse(await fs.readFile(file, "utf8")); } catch (e) { if (e.code === "ENOENT") return blankDocument(); throw e; }
}

async function writeDoc(file, doc) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  await fs.rename(tmp, file);
}

async function project() {
  let common = "";
  try { common = (await run("git", ["-C", process.cwd(), "rev-parse", "--path-format=absolute", "--git-common-dir"])).trim(); } catch {}
  return projectOf(common, process.cwd());
}

async function resolvePath({ name, path: p }) {
  if (p) return path.resolve(String(p).replace(/^~(?=\/|$)/, os.homedir()));
  return drawingPath(os.homedir(), await project(), name);
}

async function myPane() {
  const term = process.env.HC_TERMINAL_ID;
  if (!term) return null;
  const ls = JSON.parse(await run("herdr-app", ["ls"]));
  for (const s of ls.spaces ?? []) for (const t of s.tabs ?? []) for (const x of t.terminals ?? []) if (x.terminal === term) return x.pane;
  return null;
}

async function openCanvas(args) {
  const file = await resolvePath(args);
  if (!file.endsWith(".excalidraw")) throw new Error("the file must end in .excalidraw");
  try { await fs.access(file); } catch { await writeDoc(file, blankDocument()); }
  const already = current === file;
  current = file;
  if (!already) seen = await look();
  if (!already) {
    const pane = await myPane();
    await run("herdr-app", ["do", "pane.split", JSON.stringify({ direction: "right", ...(pane ? { pane } : {}), mod: "excalidraw", props: { file } })]);
  }
  return `${already ? "Already open" : "Opened"} beside you: ${file}`;
}

async function exportPng({ path: p, scale = 2 } = {}) {
  if (!current) throw new Error("open_canvas first");
  const out = p ? path.resolve(String(p).replace(/^~(?=\/|$)/, os.homedir())) : current.replace(/\.excalidraw$/, ".png");
  const svg = out.replace(/\.png$/i, "") + ".svg";
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(svg, toSvg(await readDoc(current)));
  try { await run("rsvg-convert", ["--zoom", String(scale), "--format", "png", "--output", out, svg]); }
  catch (e) { throw new Error(`rsvg-convert failed (brew install librsvg): ${e.message}. The SVG is at ${svg}`); }
  return `Saved ${out} (and ${svg})`;
}

async function readView() {
  try { return JSON.parse(await fs.readFile(viewFiles(current).state, "utf8")); } catch { return null; }
}

async function setView(args) {
  if (!current) throw new Error("open_canvas first");
  const req = { seq: Date.now(), at: Date.now(), ...planView(await readView(), args, (await readDoc(current)).elements ?? []) };
  await writeDoc(viewFiles(current).request, req);
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 100));
    const v = await readView();
    if (v?.applied === req.seq) return JSON.stringify({ inView: describeView(v) });
  }
  return "Asked the canvas to move, but it hasn't answered: is the drawing open in Herdr? (open_canvas)";
}

async function change(fn) {
  if (!current) throw new Error("open_canvas first");
  const doc = await readDoc(current);
  const out = fn(doc.elements ?? []);
  doc.elements = out.elements ?? out;
  await writeDoc(current, doc);
  seen = summarize(doc.elements);
  return out;
}

async function call(name, args = {}) {
  if (name === "open_canvas") return openCanvas(args);
  if (name === "read_canvas") {
    if (!current) throw new Error("open_canvas first");
    const shapes = await look();
    const since = changes(seen, shapes);
    seen = shapes;
    const view = await readView();
    return JSON.stringify({ shapes, changedByThePersonSinceYourLastLook: since ?? "nothing", ...(view ? { inView: describeView(view) } : {}) });
  }
  if (name === "draw") {
    const r = await change((els) => draw(els, args.shapes ?? []));
    const view = await readView();
    const away = r.created.filter((id) => { try { return outside(view, boundsOf(r.elements, [id])); } catch { return false; } });
    return `Drew ${r.created.join(", ")}${away.length ? `. Out of the person's view: ${away.join(", ")} (set_view fit to show them)` : ""}`;
  }
  if (name === "update_shape") { const { id, ...patch } = args; await change((els) => update(els, id, patch)); return `Updated ${id}`; }
  if (name === "delete_shapes") { await change((els) => remove(els, args.ids ?? [])); return `Deleted ${(args.ids ?? []).join(", ")}`; }
  if (name === "clear_canvas") { await change((els) => clear(els)); return "Cleared"; }
  if (name === "set_view") return setView(args);
  if (name === "export_png") return exportPng(args);
  throw new Error(`unknown tool ${name}`);
}

const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return;
  if (method === "initialize") {
    return send({ jsonrpc: "2.0", id, result: {
      protocolVersion: params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} },
      serverInfo: { name: "herdr-excalidraw", version: "1" }, instructions: INSTRUCTIONS,
    } });
  }
  if (method === "ping") return send({ jsonrpc: "2.0", id, result: {} });
  if (method === "tools/list") return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  if (method === "tools/call") {
    try {
      const text = await call(params?.name, params?.arguments ?? {});
      return send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }] } });
    } catch (e) {
      return send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: String(e?.message ?? e) }], isError: true } });
    }
  }
  send({ jsonrpc: "2.0", id, error: { code: -32601, message: `unknown method ${method}` } });
}

const queue = [];
let busy = false;
async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length) await handle(queue.shift()).catch(() => {});
  busy = false;
}

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  try { queue.push(JSON.parse(line)); } catch { return; }
  pump();
});
