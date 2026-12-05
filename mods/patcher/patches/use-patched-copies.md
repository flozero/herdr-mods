# use-patched-copies

The base patch: `my-main` shows the patched copies, the copies open each other, and the
layout runs the patcher. It goes first: every other patch is made on top of it and the ones before it in `PATCHES`.

## What it does

- `layouts/main.json` → `my-main.json`: the sidebar's four `sheet-side` blocks (top, spaces,
  agents, foot) show `my-sheet-side`, the top bar's `sheet-tabs` block shows `my-sheet-tabs`,
  and a floating `patcher` block on the root runs the patcher at every start (it draws
  nothing; a mod only runs while it has a place in the layout).
- `mods/sheet-side` → `my-sheet-side`: its popups (the space menu, the machines menu) open
  `my-sheet-side`, and the space menu's worktree items open `my-worktree`.
- `mods/sheet-tabs` → `my-sheet-tabs`: right-clicking a tab opens `my-menu`, the + button
  opens `my-new-menu`.
- `mods/menu` → `my-menu` and `mods/new-menu` → `my-new-menu`: the worktree items open
  `my-worktree`.

Nothing changes for the person by itself: the copies behave like Herdr's until other
patches change them.

## What it expects from Herdr's original

- `layouts/main.json`:
  - The root object has `"terminal_padding": [6, 18],` right before `"children": [`; the
    floating list goes between them.
  - Four blocks with `"mod": "sheet-side"` and one with `"mod": "sheet-tabs"`, in Herdr's
    formatting (2-space indent, one key per line).
  - If Herdr moves, renames or adds blocks: every `sheet-side` block shows `my-sheet-side`,
    every `sheet-tabs` block shows `my-sheet-tabs`, the `patcher` floating block sits on the
    root.
- `mods/sheet-side/main.js`: `footer()` opens the machines menu with
  `openOverlay({ mod: "sheet-side", kind: "popup", width: 220, …`.
- `mods/sheet-side/spaces.js`: `menu(w)` opens the space menu with
  `openOverlay({ mod: "sheet-side", kind: "popup", width: 216, height: 260, props: { menu: "space", space: w.id } })`.
- `mods/sheet-side/menus.js`: the space menu's `worktree(label, action)` opens
  `openOverlay({ mod: "worktree", kind: "dialog", …`.
- `mods/sheet-tabs/main.js`: a tab's right click opens
  `openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", …` and
  `button("tab-new", …, () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }))`.
  Its icons load from `mods/workspace-chrome/` and `mods/files/` (Herdr's folders, which
  stay), so the copies need no asset changes.
- `mods/menu/main.js`: `choose()` opens the worktree dialog with
  `if (it[1] === "worktree") openOverlay({ mod: "worktree", … props: it[2] })`.
- `mods/new-menu/main.js`: the rows `this.row("worktree", …)` (New worktree…) and
  `this.row("worktree-open", …)` (Open worktree…) each call `openOverlay({ mod: "worktree", … })`.

Not in the patch: clicks on `my-main` (theme, sizes) live in `layouts/.state/my-main.json`
and survive each rebuild. `my-main` was first made with `layout.clone` so `main`'s clicks
(the theme) carried over.

## How to check it works

- The patcher window lists every copy, no `layouts/my-main.error`.
- `herdr-app status` shows `"layout": "my-main"` and a float `patcher` with 0×0 bounds.
- Right-click a space, right-click a tab, click + in the tab bar: the menus open (the patched
  copies).
