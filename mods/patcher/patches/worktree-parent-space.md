# worktree-parent-space

A worktree's space nests in the sidebar under the space New worktree was opened from, instead
of under the first space of its repo. With two spaces on the same repo (two `~/dev/app`),
each one keeps its own worktrees.

Made on top of: `worktree-skills`.

## What it does

- `my-worktree`: New worktree, and Open worktree when it opens a new space, remember the
  space the dialog was opened from in the shared key `worktree.parents`:
  `{ "[machine, worktree folder]": spaceId }`. From a worktree's space, the new one takes
  that space's parent. With no space (Linear's `repoSpace`), nothing is remembered.
  A tag next to the dialog's title says where the space will go: "under app · space 2"
  (the number tells apart two spaces of one name), the repo's first space when there is no
  parent, else "top level".
- `my-worktree`: New worktree no longer says "Then runs <setup> in the checkout" (the setup
  shows in its terminal); Remove worktree still says what teardown runs first.
- `my-spaces`: `ordered()` puts a worktree's space under its remembered parent while that
  one is open and still a main checkout of the same repo, else under the repo's first space
  as before. `render()` forgets an entry once neither its parent nor a space on its folder
  is open.

Worktree spaces made elsewhere (Sync worktrees, the GitLab review, a worktree added by hand)
have no parent and go under the repo's first space.

## What it expects from the patched copy

- `mods/worktree/main.js`: `shared` and `setShared` imported (`claim()`), `place(s, all)`,
  `spaces` and `panes` imported, the line
  `const NAMING = ` (`rememberParent()` goes before it), in `create()` the line
  `if (p.repoSpace) await this.ensureRepoSpace(cx);` before its `run("space.new", { name…`,
  in `render()` the title's `.child(div().font_semibold().text_color(t.foreground).child(title))`
  followed by the `detail` line, `s`, `r`, `remove` and `blocked` defined before it, and
  `const runs = !r || blocked || !steps.length ? ""`, and in `open()` `else run("space.new", { folder: c.path, machine: this.on ?? "" });`.
  `this.space()` gives the space from `props().space`.
- `mods/spaces/main.js`: in `ordered()`, the `placed` set and the
  `kids = list.filter((k) => nested(k) && k.g.repo === r.g.repo)` loop; in `render()`,
  `if (changed) setShared("space.colors", kept);` with `sp` and `ids` defined before it.
  A space's `folder` is the one passed to `space.new`.

## How to check it works

- Open two spaces on the same repo (A then B). From B, New worktree: the dialog's
  tag says "under app · space 2" and its space nests under B.
  From A: under A.
- From that worktree's space, New worktree again: it nests under B too.
- Close B: its worktrees go under A.
