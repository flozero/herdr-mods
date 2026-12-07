# generated-space-name

New worktree names the space too, with the branch, from the first message. And the naming works
when Herdr wasn't started from a terminal.

Made on top of: `space-status-dot` (it goes after every other patch).

## What it does

- `mods/worktree` → `my-worktree`: the namer replies with two lines, `branch: <words>` and
  `space: <title>` (2 to 4 words in the message's language). The branch goes in the branch field,
  the title in the space name field, each until it is typed by hand. A space name given by
  another mod (Linear's `name`) counts as typed.
- A reply without `branch:` (a `branchAgent` that only gives a name) still names the branch from
  its last line, and leaves the space name alone.
- `claude -p` runs with `--setting-sources user`, not `""`: the person's `~/.claude/settings.json`
  `env` (Bedrock, a gateway) is how claude logs in. Without it, Herdr opened from the Dock got
  "Not logged in" and the field stayed empty.

## What it expects from Herdr's original

- Only code added by `new-worktree-dialog` and `configurable-agent`: the last line of `NAMING`
  and `toSlug`, `typedBranch()`, `suggest()`'s `typedBranch()` check, its `let name` /
  `toSlug(r.stdout)` lines and its `this.input.set_value(name);`, `namer()`'s
  `"--setting-sources", ""` line, and the "Naming the branch from the message…" text.

## How to check it works

- Open Herdr from the Dock, ⌘⇧N, type "corriger le bug de login sur la page admin": the branch
  becomes `<prefix>fix-admin-login-bug` and the space name something like "Corriger login admin".
- Type a space name first, then a message: only the branch is named.
