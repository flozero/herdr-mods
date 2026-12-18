# gitlab-review

`./install-gitlab-review.sh` installs `gitlab-review` (the window) and `gitlab-review-open` (the launcher).

## What it does

Review GitLab merge requests in a Herdr window: a person picker at the top of the list (you by default, `p` for someone else) with four filters on that person: to review, authored, recent merged and ignored (`1`–`4`), a blue dot on a merge request with something new since you opened it, and on a merge request two tabs, as on GitLab: **Overview** (the description, the pending comments, then the activity oldest first: threads and events such as commits, approvals or reviewers on one timeline, a resolved thread folded to one line; a line thread shows its code, a click opens the line in Changes) and **Changes** (the diff, split or unified, with the threads and pending comments on their lines). The right sidebar shows the MR details in Overview and the git history in Changes: **All** shows every change of the branch, a commit only its own (comment on a line from All).

- **Ask the agent** (`g`, or Send to ▾ → the agent, `⌥↵`, in the comment box) opens the branch's worktree (made and set up the first time, like Editor), the branch's review in its space, and the agent on its right: one agent per branch, which also gets the rebase and the local review. It may change files there to try something, but is told never to commit, push or post unless you ask. Before its first answer on a merge request it asks whether you understand it; if not, it teaches it first with the `sdlc-teach` skill (installed with the mod, GitLab or GitHub: short lessons, a drawing in Excalidraw, each claim at `path:line`, after AI Hero's `/teach`).
- **On the merge request**: edit the title (click it), the description and labels; resolve threads; apply a reviewer's suggestion (`Suggest a change` in the comment box writes one); edit or delete your comments; reactions; re-request a review; mark files viewed (`v`, kept on this computer, reset when the file's diff changes). When the branch is behind its target, ask the agent to rebase it.
- **Sidebar**: the branch and the one it goes into (click copies the branch), and the Linear issues the Linear integration linked (click opens the issue in Linear's desktop app, the browser on Linux; its bot's comment is hidden from the threads).
- **Actions** (the `Actions ▾` button in the sidebar): mark as ready or draft, open in the browser or in VS Code or Zed (the editor picked is the one Sentry and the status bar use too), copy the link, ignore, search, reload.
- **Open in** (on a file's header in Changes, or `e`): the file, at the cursor's line, in VS Code or Zed, in the branch's checkout.
- **The comment box**: `Add to review` (`⌘↵`) keeps the comment pending; `Send to ▾` sends the review to the agent or to GitLab; `Review ▾` approves or requests changes (with the pending comments and the text, if any), closes, closes with the text as a comment, reopens, or discards the pending comments.
- **Local review**: on a branch without a merge request (or opened with `local`), comments on the code go to an agent working in the checkout (`a`), which changes the code. When the branch has an open merge request, Review ▾ still approves it or requests changes on GitLab (with your GitLab pending comments, the local notes stay for the agent).
- **Review rules**: with `rulesUrl`, the agent you ask (`g`) knows the rules that match the merge request's files.

## Keys

| macOS | Linux | |
| --- | --- | --- |
| `cmd-shift-g` | `cmd-shift-g`, or `ctrl-alt-g` | open the window, on the merge request of the focused folder |
| `cmd-g` | `cmd-g`, or `ctrl-shift-g` | the branch's review in a pane on the right (its merge request, or the local review without one); when it is open, goes to it, then closes it |
| `alt-enter` | `alt-enter` | ask the agent, in the window |
| `cmd-r` | `cmd-r`, or `ctrl-r` | refresh, in the window |

From `keys/gitlab-review.json` and `keys/gitlab-review.linux.json`. The other keys are shown at the bottom of the window.

## Config

`mods/gitlab-review/config.json` (made from `config.example.json` on install, kept on update):

| Key | Default | |
| --- | --- | --- |
| `rulesUrl` | `""` | optional, `https://` only: a URL that answers `{ "rule_sets": [{ "page_title", "page_url", "mode", "globs", "body" }] }` |
| `agent` | `["claude"]` | the agent command; the first message is its last argument |
| `agentName` | from `agent` (`claude` → `Claude`) | the name shown on buttons and messages |

## Requirements

- `glab`, logged in (`glab auth login`) on the GitLab instance of the repository.
- `git`.
- The agent CLI (`claude` by default).

## Security

- Merge request titles, descriptions and comments are written by other people and go to the agent: a hostile one can try to steer it (prompt injection). Ask runs Claude in plan mode with a deny list, which narrows what it can do but is no sandbox; the local review agent runs with your agent's normal permissions.
- Branch names that aren't plain (`[A-Za-z0-9_./-]`) are left out of the commands suggested to the agent.
- Links from merge requests and rules open only when they are `http(s)`.
- The review rules (`rulesUrl`) go into the agent's prompt as they are: point it only at a source you trust.
- Opening a merge request in an editor runs the repository's `.herdr/settings.json` worktree `setup` (see the worktree README). A new worktree's space (editor, review, agent) nests in the sidebar under a space of its repo (with the patcher's `worktree-parent-space`): with several open, a dialog asks which one (the shown one first, `↑↓`, `↵`, `1`–`9`, `esc` cancels).
