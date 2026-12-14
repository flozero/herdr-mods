# sentry

`./install-sentry.sh` installs `sentry` (the window), `sentry-current` and `sentry-open` (launchers).

## Setup

None. Open the window and click **Connect Sentry**: your browser asks you to accept, and that's all. No auth token, no OAuth app. Everything, reads and writes, goes through Sentry's MCP server (`https://mcp.sentry.dev`) as you.

## What it does

Sentry issues in a Herdr window: your issues or your teams', with their stack traces, breadcrumbs, tags and activity, and edits to the status, assignee and priority, and notes. The issues the focused terminal mentions come first.

- **The list**: the person menu (`p`) shows the issues assigned or suggested to you, you and your teams, one team, or everyone. `1`–`4` (or `Tab`) switch between Unresolved, For review, Escalating and Archived; `t` picks the period (1h to 90d) and `f` the sort. `/` searches, and takes a pasted issue id or Sentry link too.
- **An issue** opens full width. The exceptions come newest first with their frames, newest frame first: runs of library frames are folded (a click unfolds them), and a frame whose file is in the repo opens at its line in the editor picked in GitLab Review (VS Code or Zed, the first installed otherwise). Then the last breadcrumbs, the environment and release spread, the tags, the related issues (they open on top, `Esc` comes back) and the activity, with its notes.
- **The sidebar**: **Open in Sentry**, **Actions**, the properties (status `s`, assignee `⇧A`, priority `p`, project, events and users, first and last seen, environment and release), the linked issues and the suspect commit.
- **Status** (`s`): unresolved, resolved, resolved in the next release, ignored until it escalates, for an hour, a day, a week, or forever. `⇧R` resolves, `⇧I` ignores until it escalates. `a` assigns to you.
- **Notes** (`m`): a Markdown note in the issue's activity, seen by the whole team. `⌘↵` adds it.
- **Shared with the other mods**: each issue opened writes its id and links to `~/.herdr/links/<ID>.json`. A Linear link opens in Linear's desktop app (the browser on Linux).
- **Actions → Start a new worktree with agent** (`w`) opens Herdr's New worktree (`worktreeMod`) filled in: the branch `<prefix>/sentry-<id>`, the id as the space's name, and in the first message, under an empty line where the cursor is, the issue, its app frames, the last breadcrumbs, the main tags, the suspect commit and the related issues: you see what the agent gets before it starts. Pick the workflow there (for example the `workflow-investigate` skill), write above it, change what you want, then `⌘↵`: its space nests under the shown space of the repo, or the one picked in the dropdown next to the dialog's title, which lists every root space: one of another repo makes the worktree in that repo, with its worktrees settings. The repo is the one with the most files from the stack trace among where Sentry was opened from, the open spaces and `worktreeRepo`, else the one named after the Sentry project.
- **Edits show at once**: status, assignee, priority and notes change on screen before Sentry answers; the saves go one after the other, with **Saving…** in the header while any are on their way. A save Sentry refuses puts the issue back and leaves a red bar at the top: **Go back to the issue** (with the note you typed, ready to send again), **Retry**, **Copy error**, `×`.
- **Ask the agent** (`k`, or `⌥↵` in the note box) opens a read-only agent on the right to answer questions about the issue. Nothing is posted.

## Keys

| macOS | Linux | |
| --- | --- | --- |
| `cmd-s` | `cmd-s`, or `ctrl-shift-s` | the Sentry issue the focused terminal mentions (or the list) |
| `cmd-shift-s` | `cmd-shift-s`, or `ctrl-alt-s` | open the window |
| `cmd-r` | `cmd-r`, or `ctrl-r` | refresh, in the window |

From `keys/sentry.json` and `keys/sentry.linux.json`. The other keys are in the shortcuts window: `ctrl-shift-h`, or **Shortcuts** at the bottom right. Type to search it, by name or by key (`cmd r` finds ⌘R).

## Config

`mods/sentry/config.json` (made from `config.example.json` on install, kept on update):

| Key | Default | |
| --- | --- | --- |
| `org` | `""` | the organization slug, empty for your first one |
| `team` | `""` | the team the list starts on, empty for your own issues |
| `environment` | `""` | the environment to show, empty for all |
| `repo` | `""` | the repository to work in by default (`~/` allowed); `worktreeRepo` wins |
| `worktreeRepo` | `""` | the repository to work in by default |
| `worktreeMod` | `"my-worktree"` | the worktree dialog to open for a new worktree, `null` for plain `git worktree` |
| `branchPrefix` | your GitLab username | the branch prefix (`<prefix>/sentry-<id>`) |
| `agent` | `["claude"]` | the agent command; the task is its last argument |
| `agentName` | from `agent` (`claude` → `Claude`) | the name shown on buttons and messages |
| `agentAskArgs` | `null` | extra arguments for Ask; `null` with `claude` means `--permission-mode plan` plus a deny list of edits, commits, pushes, Sentry writes and Linear writes, `null` with another agent means none |
| `refreshSeconds` | `120` | how often the list refreshes (each refresh is one `node` run, one MCP session) |
| `taskContext` | `true` | put the frames, breadcrumbs and tags in the agent's first message |
| `terminalIssues` | `true` | show the issues the focused terminal mentions first |

`skill` is gone: the workflow is picked in the New worktree dialog.

## Requirements

- `node`, for `cli/sentry-me.mjs`. Connect Sentry runs `node ~/.config/herdr-app/mods/sentry/cli/sentry-me.mjs login` (you can run it by hand too). The tokens are kept in `~/.config/herdr-sentry/mcp.json` (folder `0700`, file `0600`).
- The agent CLI (`claude` by default). The Ask deny list names the `sentry` MCP server's write tools; add that server to your agent to let it read Sentry itself.
- `git`, to find the stack trace's files in the repo. `glab`, optional: the default branch prefix.

## Left out

- **Seer** (`analyze_issue_with_seer`): not in the window.
- **Merging, deleting and bulk edits**: the MCP tools edit one issue at a time.
- **Linking a Linear issue**: Sentry's `link_issue` needs the Linear app installed in the organization. The linked issues Sentry already has are shown.
- **The event list and charts**: only the latest event is shown.

## Security

- No auth token: the sign-in is OAuth with PKCE against Sentry's MCP server, on `127.0.0.1` only. `sentry-me.mjs batch`, used for every read, takes only read tools (`find_*`, `get_*`, `search_*`, `whoami`).
- Issue titles, messages, breadcrumbs and tags come from the events your apps send, and anyone with a public DSN can send one: they go to the agent as its first message, so a hostile event can try to steer it (prompt injection). The task says to read them as data. The agent started in a new worktree runs with its normal permissions; Ask runs Claude in plan mode with a deny list, which narrows what it can do but is no sandbox.
- A frame opens in the Code tab only when its file is found in the repo by `git ls-files`; the paths from Sentry never reach a shell unquoted.
