# worktree-parent-space

A worktree's space nests in the sidebar under the space New worktree was opened from, instead
of under the first space of its repo. With two spaces on the same repo (two `~/dev/app`),
each one keeps its own worktrees.

Made on top of: `worktree-skills`.

## What it does

- `my-worktree`: New worktree, and Open worktree when it opens a new space, remember the
  space the dialog was opened from in the shared key `worktree.parents`:
  `{ "[machine, worktree folder]": spaceId }`. From a worktree's space, the new one takes
  that space's parent. Opened without a space (Linear's and Sentry's New worktree, which pass
  only the folder), it takes the shown space when that one is a main checkout of the repo,
  else the repo's first.
  Next to the dialog's title, a dropdown "under app · space 2 ▾" lists the root spaces of
  its machine (a main checkout, not a worktree's), each with its repo's folder; ✓ on the
  chosen one, esc or a press outside closes it. Picking a space of another repo makes the
  worktree in that repo: the title, its worktrees settings (`directory`, so app's
  `.claude/worktrees`, the others' `~/.herdr/worktrees/<repo>`), its setup and its skills
  follow, and its space nests under the one picked. When no root space is on the repo it was
  opened on, the menu ends with that repo: "under a new app space" (Linear, Sentry) or
  "app, top level". Opened outside a git repo, the dropdown says "choose a space".
- `my-worktree`: New worktree no longer says "Then runs <setup> in the checkout" (the setup
  shows in its terminal); Remove worktree still says what teardown runs first.
- `my-sheet-side` (`menus.js`, the space menu) and `my-menu`: a worktree's space's menu has **Move under…** when its repo has
  two main-checkout spaces or more on its machine (read where their first terminal is):
  the list, ✓ on the current parent, ← Back; a pick writes `worktree.parents` and the
  sidebar moves it. Dragging can't do it: `ordered()` puts a worktree back under its parent.
- `my-sheet-side` (`spaces.js`): `ordered()` puts a worktree's space under its remembered parent while that
  one is open and still a main checkout of the same repo, else under the repo's first space
  as before. `rows()` forgets an entry once neither its parent nor a space on its folder
  is open.

The GitLab review (Open the review, Open in the Herdr editor, Ask the agent) writes `worktree.parents`
too: with several spaces on the repo it asks which one, the shown space (or the one it nests
under) first. Worktree spaces made elsewhere (Sync worktrees, a
worktree added by hand) have no parent and go under the repo's first space.

## What it expects from the patched copy

- `mods/worktree/main.js`: `shared` and `setShared` imported (`claim()`), `place(s, all)`,
  `spaces` and `panes` imported, the line
  `const NAMING = ` (`rememberParent()` goes before it), in `create()` the line
  `if (p.repoSpace) await this.ensureRepoSpace(cx);` before its `run("space.new", { name…`,
  in `render()` the title's `.child(div().font_semibold().text_color(t.foreground).child(title))`
  followed by the `detail` line, `s`, `r`, `remove` and `blocked` defined before it, and
  `const runs = !r || blocked || !steps.length ? ""`, and in `open()` `else run("space.new", { folder: c.path, machine: this.on ?? "" });`.
  `this.space()` gives the space from `props().space`.
- `mods/menu/main.js`: `checkout()`, `items(p, git)` with its `case "space":` list, `choose()`,
  `render()` reading `items(props(), this.git)`, `menuIcon()`.
- `mods/sheet-side/spaces.js`: in `ordered()`, the `placed` set and its loop over
  `worktrees.get(r.g.repo)`; in `rows()`, the loop dropping `colors` of closed spaces, with
  `sp` and `ids` defined before it; the space menu's popup height 300 (330 after).
- `mods/sheet-side/menus.js`: the space menu's git check (`this.git = … ? "main" : "linked"`),
  `spaceItems()`, its `command("Rename", …)` item and `function machinesFromSpaces()`
  (`parentKey` and `parentsFor` go before it).
  A space's `folder` is the one passed to `space.new`.

## How to check it works

- Open two spaces on the same repo (A then B). From B, New worktree: the dialog's
  tag says "under app · space 2" and its space nests under B.
  From A: under A.
- From that worktree's space, New worktree again: it nests under B too.
- Close B: its worktrees go under A.
- Right-click a worktree's space, Move under…, pick the other space: it moves there.
- With A and B open and B shown, Linear's (or Sentry's) Start a new worktree: the dialog shows
  "under app · space 2 ▾". Open it, pick space 1, ⌘↵: it nests under A.
- Pick a space of another repo (herdr-app): the title says "New worktree of herdr-app", the
  line under it its worktrees folder; ⌘↵ makes it there, under that space.
- From B, the GitLab review's Open in the Herdr editor on a new branch: it asks, space 2 first; ↵: its space nests under B.
