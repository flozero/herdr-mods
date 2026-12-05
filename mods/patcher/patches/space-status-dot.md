# space-status-dot

Each space's row in the sidebar ends with its agents' state, the agents list's mark: a spinner
while one works, "Needs you" when one is blocked, a filled dot when one finished, a ring when
they're idle, nothing without agents. As in Herdr's own screenshots; its shipped mod has no mark
on the row (only `glyph()` in the narrow rail). A worktree's space shows its own, its parent its own:
nothing rolls up, the worktrees are always shown under it.

Made on top of: `worktree-parent-space`.

## What it does

- `my-sheet-side` (`spaces.js`): `row()` adds `stateDot(t, id, w.status, names)` after the git tail. `w.status` is
  the space's most urgent agent status (`spaces()`), so the dot follows the space, not a tab.
- One mark per space, the most urgent: "Needs you" there and in the agents list, which says which
  agent. Its tooltip names the agents in that state, as the agents list names them (pane name,
  tab name, title): "docs nav · needs you".
- No branch on the right anymore: the space's name says it (a worktree is named after its
  branch) and the footer shows it. `gitTail()` keeps the repo when the name doesn't say it (not
  for a worktree) and ahead/behind.
- The narrow rail (`compact()`) keeps its `glyph()`.

## What it expects from Herdr's original

- `mods/sheet-side/spaces.js`: the header comment's line ending in
  `ahead/behind. Agent state lives in the agents list, not here. Click to`, the `herdr` import
  starting `import { spaces, machines, panes, run,`, `tone(t, status)`, and in `row()` the line
  `.child(g ? this.gitTail(g, tree, w.name, t) : div().flex_1()),` closing the row's `h_flex`;
  `gitTail()`'s comment, its `const raw = g.branch ?? "detached";` and its `branch`, `repo` and
  `where` lines.
- `herdr`: `agents()` with `space`, `status`, `pane_name`, `tab_name`, `title`; a space's
  `status` (blocked > done > working > idle, or null).
- The agents list's marks (`mods/sheet-side/agents.js`, `mark()`): the spinner
  `mods/workspace-chrome/spinner.svg`, the "Needs you" badge, a 7px dot, a 7px ring. Change both
  together.

## How to check it works

- An agent working in a worktree's space: a spinner on that row, not on its parent's.
- It asks for a permission: its row says "Needs you", the tooltip "<name> · needs you", as the
  agents list does.
- It finishes while another space is shown: a green dot; look at it: a ring.
- A space with only shells: no mark.
- A space on a branch other than its name (`me/fix` in `fix`, or `main` renamed): no branch on its row.
