# new-space-here

New space starts where you are: the focused terminal's folder, else the shown space's
first terminal's, instead of what Herdr picks when the focus isn't on a terminal (the folder
the space was made in, or home).

Made on top of: `new-worktree-dialog`.

## What it does

- `my-new-menu` (+ in the tab bar): New space passes `{ folder, machine }`.
- `my-menu` (the menu with New space, Keybinds, Theme): the same. `my-main` sets `"terminal_menu": "my-menu"` so the menus Herdr opens itself are the copy too.
- `my-sheet-side`: the sidebar's New space button, and each machine group's + when the shown
  space is on that machine (`here()` in `spaces.js`).

## What it expects from Herdr's original

- `layouts/main.json`: the root's `"titlebar": "none",` line (`terminal_menu` goes after it).
- `mods/new-menu/main.js`: `const KNOWN = "new-menu.agents";` (`here()` goes after it) and
  the row `"New space", () => run("space.new"), shortcut("space.new")`. `spaces` and `panes`
  are imported.
- `mods/menu/main.js`: `place(s)` ending `|| s.folder;` then `}` (`here()` goes after it) and
  the item `["New space", "space.new", {}]`.
- `mods/sheet-side/spaces.js`: `place(s, ps)` ending `|| s.folder;` then `}` (`here()` goes
  after it) and the machine rows' two `run("space.new", { machine: m ?? "" })`.
- `mods/sheet-side/main.js`: the import `import { SpaceList } from "./spaces.js";` and the
  button `"New space", () => run("space.new"))`.

## How to check it works

- `cd` somewhere in a terminal, click a mod pane (Files), then + → New space: the new
  space's terminal starts in that folder.
- The same with New space at the top of the sidebar.
