# excalidraw

`./install-excalidraw.sh` installs `excalidraw`.

## What it does

An Excalidraw canvas beside the terminal. Drawings are kept per project in `~/.herdr/drawings/<project>/`, the project being the repository (its worktrees share it) or the current folder. An MCP server lets an agent draw on it while you watch, and read what you changed.

Add the MCP server to your agent, for Claude:

```sh
claude mcp add -s user excalidraw -- node ~/.config/herdr-app/mods/excalidraw/mcp/server.mjs
```

It runs over stdio (no network port) and has eight tools: `open_canvas`, `read_canvas`, `draw`, `update_shape`, `delete_shapes`, `clear_canvas`, `set_view`, which moves what you see (fit shapes or the whole drawing, center on a point, zoom in or out, pan), and `export_png`, which saves the drawing as a PNG (plain strokes, through `rsvg-convert` from `brew install librsvg`) for a merge request.

The canvas and the agent share the view through two hidden files next to the drawing: `.<name>.excalidraw.view.json`, what the canvas shows (`read_canvas` reports it, and `draw` says when a shape lands out of it), and `.<name>.excalidraw.view-request.json`, where `set_view` asks it to look.

The canvas follows excalidraw.com: the style panel (stroke, background and fill, stroke width and style, sloppiness, edges, arrow type sharp, curved or elbow, arrowheads at either end, font family, size and alignment, opacity, layers, align and distribute, group), arrows that bind to shapes and whose points you drag (the middle of a segment adds a bend), labels on shapes and arrows, several-point lines by clicking, Shift to snap angles, Alt-drag to copy. The MCP's `draw` and `update_shape` take the same styles, and `read_canvas` names the ones you changed.

## Keys

| macOS | Linux | |
| --- | --- | --- |
| `cmd-l` | `cmd-l`, or `ctrl-alt-e` | open the canvas |

From `keys/excalidraw.json` and `keys/excalidraw.linux.json`. `cmd-shift-e` opens the editor in a tab now: the install takes it off Excalidraw, unless you changed it.

In the canvas, as on excalidraw.com: `V` `H` `R` `D` `O` `A` `L` `P` `T` `E` (or `1`–`0`) pick a tool, `Q` keeps it after drawing, `Ctrl+G` / `Ctrl+Shift+G` group and ungroup, `Ctrl+[` `Ctrl+]` (with `Shift`: to the back, to the front) reorder, `Shift+H` / `Shift+V` flip, `Ctrl+D` duplicates, `Shift+1` fits the drawing, `Shift+2` the selection, `Enter` labels the selected shape or arrow, and `Enter` or `Esc` ends a line being clicked out.

## Config

None.

## Requirements

`node`, for the MCP server.

## Security

- A drawing `name` and `project` stay inside `~/.herdr/drawings/` (only letters, digits, `.`, `_`, `-` and spaces, no leading dot).
- `open_canvas` also takes a `path`: the agent can open and overwrite any `.excalidraw` file you can.
