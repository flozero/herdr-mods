# linear

Not installed anymore: `./install-linear.sh` copies only `cli/linear-me.mjs` (to `~/.config/herdr-app/herdr-mods/`, for the watchers) and removes the window, its launchers and its keys. Agents write to Linear through the `linear-me` MCP, and an issue opens in Linear's desktop app. The code below is kept as it was.

## Setup

None. Open the window and click **Connect Linear**: your browser asks you to accept, and that's all. No API key, no OAuth app. Everything, reads and writes, goes through Linear's MCP server (`https://mcp.linear.app`) as you.

## What it does

Linear issues in a Herdr window: your issues, saved views and projects, comments, and edits to the title, description, status, assignee, priority, labels, project, cycle and due date. The issues the focused terminal mentions come first.

- **Home** (`cmd-shift-i`, `ctrl-alt-i` on Linux): two tabs, **Projects** and **Views** (`Tab` switches). Each shows its favorites, the ones you opened last, then all of them; the projects load their next page as you scroll. Type to find one by name. `⌃D` or the star makes it a favorite: the favorites are kept by the mod, not in Linear (the MCP server doesn't give Linear's). **My issues** lists your open issues across every team and project; `Esc` there comes back home. Lists load their next page as you scroll too.
- **In a project or a view**, the **People** menu shows only the issues of the people you check: you by default, uncheck yourself to see everyone, or check several people (or Unassigned). The choice is kept per project and view.

- **An issue** opens full width: the description, the activity, then the comments. On the right: **Open in Linear**, **Actions**, the properties, the relations (parent, sub-issues, blocked by, blocking, related, duplicate of; a click opens one), the labels and the project.
- **Title and description** are edited where they are, as in Linear: click one (or `e` for the description) and it becomes a field; leaving it saves (`Esc`, `⌘↵`, or a click elsewhere; `↵` in the title). An empty description shows "Add a description…".
- **Properties** are edited from the sidebar, as in Linear: click status (`s`), assignee (`⇧A`), priority (`p`), cycle (`⇧C`), due date (`⇧D`), or the **Labels** (`l`) and **Project** (`⇧P`) titles. Each opens a list to filter by typing; labels toggle and the list stays open. The due date takes a typed date (`2026-12-03`, `3/12`, `30`) or Today, Tomorrow, Friday, Next week, In two weeks.
- **Actions → Start a new worktree with agent** opens Herdr's New worktree (`worktreeMod`) filled in: the issue's branch, its id as the space's name, and in the first message, under an empty line where the cursor is, the issue with its description and recent comments: you see what the agent gets before it starts. Change them there, write above it (a click on a skill in the sidebar adds it), then `⌘↵`: the setup runs, the branch starts from origin's default one, the space nests under the shown space of the repo, or the one picked in the dropdown next to the dialog's title, which lists every root space: one of another repo makes the worktree in that repo, with its worktrees settings (else under its first, made if none is open). The repo is the parent git repo of where Linear was opened from (a worktree gives its main checkout), else the focused pane's, else `worktreeRepo`; the other repos aren't offered. The skills are described in the worktree mods' README.
- **Actions → Copy the Linear link** copies the issue's URL (as `ctrl-y`).
- **Work with the agent** (`c`) starts the configured agent on the issue: in a new tab of an open space, in a checkout already on the issue, or in a new worktree of the parent repo only (through the worktree mods' dialog when `worktreeMod` is set). Its first message is the issue, its description and recent comments, and the downloaded images.
- **Edits show at once**: status, assignee, properties, labels, title, description and comments change on screen before Linear answers; the saves go one after the other, with **Saving…** in the header while any are on their way. A save Linear refuses puts the issue back and leaves a red bar at the top: **Go back to the issue** (with the comment or the text you typed, ready to send again), **Retry**, **Copy error**, `×`.
- **New issue** (`n`, or `+` in the header) opens a form: team (`⌃T`), title, Markdown description, assigned to you (`⌃M`). The project, labels, priority and team come from where you are: the project tab, the view's team, and the project and labels every listed issue shares; click a chip to drop it. `⌘↵` creates it and opens it.
- **Ask the agent** (`k`, or `⌥↵` in the comment box) opens a read-only agent on the right to answer questions about the issue. Nothing is posted.

## Keys

| macOS | Linux | |
| --- | --- | --- |
| `cmd-i` | `cmd-i`, or `ctrl-shift-i` | the issue of the focused tab (or the list): its id in the branch, folder or tab name, else a Linear link shared for an id there (see Links) |
| `cmd-shift-i` | `cmd-shift-i`, or `ctrl-alt-i` | open the window, on the home |
| `cmd-r` | `cmd-r`, or `ctrl-r` | refresh, in the window |

From `keys/linear.json` and `keys/linear.linux.json`. The other keys are in the shortcuts window: `ctrl-shift-h`, or **Shortcuts** at the bottom right. Type to search it, by name or by key (`cmd r` finds ⌘R).

## Config

`mods/linear/config.json` (made from `config.example.json` on install, kept on update):

| Key | Default | |
| --- | --- | --- |
| `language` | `"en"` | `"en"` or `"ko"` |
| `agent` | `["claude"]` | the agent command; the task is its last argument |
| `agentName` | from `agent` (`claude` → `Claude`) | the name shown on buttons and messages |
| `agentAskArgs` | `null` | extra arguments for Ask; `null` with `claude` means `--permission-mode plan` plus a deny list of edits, commits, pushes and Linear writes, `null` with another agent means none |
| `refreshSeconds` | `120` | how often the lists refresh (each refresh is two `node` runs, one MCP session each) |
| `taskContext` | `true` | put the description, comments and images in the agent's first message |
| `terminalIssues` | `true` | show the issues the focused terminal mentions first |
| `nestSubIssues` | `true` | sub-issues under their parent |
| `cacheDays` | `30` | how long cached issues and images are kept |
| `worktreeMod` | `"my-worktree"` | the worktree dialog to open for a new worktree, `null` for plain `git worktree` |
| `worktreeRepo` | `""` | the repository to work in by default |
| `branchPrefix` | your GitLab username | the branch prefix (`<prefix>/<branch>`) |

## Requirements

- `node`, for `cli/linear-me.mjs`. Connect Linear runs `node ~/.config/herdr-app/mods/linear/cli/linear-me.mjs login` (you can run it by hand too). The tokens are kept in `~/.config/herdr-linear/mcp.json` (folder `0700`, file `0600`) and refreshed on their own; `linear-me.mjs logout` forgets them.
- The agent CLI (`claude` by default). The Ask deny list names the `linear-me` MCP server's write tools; add that server to your agent to let it read Linear itself.
- `glab`, optional: the default branch prefix and merge request links.
- `curl` and `file`, for the images.

## What the MCP server doesn't give

Linear's public API (`api.linear.app/graphql`) refuses the MCP token, and has no sign-in without an OAuth app of your own, so the mod only uses what the MCP tools return. Left out or reduced:

- **Issue history**: only status changes (from the issue's state history), without who made them. Assignee, label, priority, title, project, cycle and due date changes aren't shown.
- **Project activity**: no history events; project updates and comments are shown.
- **Project progress**: the progress bar is hidden.
- **Favorite projects**: Linear's favorites aren't in the MCP tools, so the home keeps its own.
- **Merge request status**: Linear's MR metadata (draft, review, conflicts) isn't there; an issue's MR shows as merged when the issue is completed, closed when it's canceled, open otherwise. It appears once the issue was opened.
- **Reactions** on issues and comments, **sub-issue order**, **status colors** (taken from the status type) and **cycle numbers**.
- **Your email** isn't needed anymore (`email` is ignored): the MCP knows who you are.

## Links

`~/.herdr/links/<ID>.json` holds the links of an item from another mod (`{ id, from, url, links }`), with no tie between the mods: the Sentry mod writes the linked issues of each issue it opens. When the branch, folder or tab names no Linear issue, `cmd-i` looks for a file whose id is in them, and opens the first Linear issue its links point to; with none, the issue whose title names that id (`list_issues` searched for it). It opens straight on the detail, with Loading… until it's found.

## Security

- No API key: the sign-in is OAuth with PKCE against Linear's MCP server, on `127.0.0.1` only, and the answer must carry the sign-in's `state`. `linear-me.mjs batch`, used for every read, takes only read tools (`get_*`, `list_*`, `whoami`).
- Issue text and comments are written by other people and go to the agent as its first message: a hostile issue can try to steer it (prompt injection). Work with the agent runs with your agent's normal permissions; Ask runs Claude in plan mode with a deny list, which narrows what it can do but is no sandbox.
- Images are fetched over https only (`--proto =https`), at most 20 MB each, and kept under hashed names.
