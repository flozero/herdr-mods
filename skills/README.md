# skills

The workflows and their steps (`workflow-*`, `sdlc-*`, `ui-*`; `workflow-build` is `workflow-linear-build` with no Linear issue), generic: nothing in them names a company, its repos or its tools. Skills tied to a workplace live in that workplace's own repo and are linked into `~/.claude/skills` from there; `./install-skills.sh` leaves a linked skill alone.

`./install-skills.sh` copies each `skills/<name>/SKILL.md` still here to `~/.claude/skills/<name>/` (a copy you edited is kept, and a skill this repo no longer ships is removed unless you edited it), `hooks/*.sh` to `~/.claude/hooks/`, `statusline/statusline.sh` to `~/.claude/statusline.sh`, and links `florent/florent.md` (how Florent talks and writes) to `~/.claude/florent.md`, imported by `~/.claude/CLAUDE.md` so every session reads it.

## Compaction

In `~/.claude/settings.json`, not set by the install:

```json
"autoCompactWindow": 200000,
"hooks": {
  "PreCompact": [{ "hooks": [{ "type": "command", "command": "sh \"$HOME/.claude/hooks/handoff-compact.sh\"" }] }],
  "SessionStart": [{ "matcher": "compact", "hooks": [{ "type": "command", "command": "sh \"$HOME/.claude/hooks/after-compact.sh\"" }] }]
}
```

A session compacts at 200k tokens instead of near the model's window. `handoff-compact.sh` makes the summary a handoff (goal, step, decisions, work, next action, open questions, pointers); `after-compact.sh` sends the agent back to the memory file and the current step's skill.

## Status line

In `~/.claude/settings.json`, not set by the install:

```json
"statusLine": { "type": "command", "command": "sh ~/.claude/statusline.sh", "refreshInterval": 5 }
```

One line, from what Claude Code sends the status line, with `jq`, `awk` and `git` (optional):

```
abcdef12 | Opus 5 (1M) medium | ━━●─────── 23% | cached:1.4M | ~/dev/app@my-branch +42 -7
```

The session id's first 8 characters, the model and effort, `sandboxed` in red when the session is (from `IS_SANDBOX` or `CLAUDE_CODE_SANDBOXED`: the status line's input has no sandbox field), the context filled out of the model's real window (1M too, not 200k), the cached tokens, and the folder, branch (or short SHA) and its staged and unstaged `+adds -dels`. A segment with nothing to show is left out. Without `jq` it prints an empty line. Edit `~/.claude/statusline.sh` to drop, reorder or add a segment: the next `./install-skills.sh` puts this one back.
