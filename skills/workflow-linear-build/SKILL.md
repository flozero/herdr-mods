---
name: workflow-linear-build
description: "Build a Linear issue end to end, from understanding it to Released: grill, risk, spec, sub-issues, merge requests, watch, deploy, recap. Takes an issue id, or a request it finds or creates the issue for."
argument-hint: "<Linear ID | request>"
---

# Build a Linear issue

check ~/.sdlc-config.json to retrieve user informations for each apps
Each step is a skill: Read its `../<name>/SKILL.md` (from this skill's base directory) and follow it. Go on by yourself; at ✋ stop until the User says yes.

0. **The issue**. An id (`ABC-123`): `get_issue`. A request in words: `list_issues` (`query`, open and recently closed) for one about it. ✋ Show the matches; the user picks one, or none: create it with `sdlc-linear-issue-update` (**Issue**, without searching again: team, title and description from the request). Open the issue in Linear's desktop app (`sdlc-linear-issue-update`, **Open**).
1. `sdlc-linear-issue-update`: assign to the user, **In Development**.
2. `sdlc-rebase`
3. `sdlc-grill` ✋
4. `sdlc-complexity`
5. Small and unambiguous (risk 0-1, one merge request): go to 8.
6. `sdlc-to-spec` ✋
7. `sdlc-to-tickets` when the spec has several merge requests.
8. One merge request: `sdlc-build-mr`. Several: `sdlc-orchestrate`.
9. `sdlc-confirm-followup` ✋
10. `sdlc-watch-mr`, until each merge request is merged or closed.
11. `sdlc-deploy` ✋
12. `sdlc-linear-issue-update`: **Released**, and `[recap]`: what was deployed, and how and why it differs from `[spec]`.
13. `sdlc-cleanup`

Done when the issue is Released, its `[recap]` posted and the worktrees removed.

## Conventions

`../sdlc-conventions/SKILL.md`. The **memory file** is `~/.herdr/workflows/<ID>.md`: create it at step 1 (issue id, title, url, branch, worktree).
