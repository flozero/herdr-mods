---
name: workflow-build
description: "Build a change end to end without Linear: grill, risk, spec, merge requests, watch, deploy, recap, cost. Use when the User starts work that has no Linear issue (a request in his words, not an id like ABC-123)."
argument-hint: "<the request>"
---

# Build without Linear

check ~/.sdlc-config.json to retrieve user informations for each apps
`workflow-linear-build` with no issue: the memory file holds what the issue's comments would. Each step is a skill: Read its `../<name>/SKILL.md` (from this skill's base directory) and follow it. Go on by yourself; at ✋ stop until the User says yes.

1. **Capture**: create the memory file (below) with the request in the User's words, the repo, the branch, the worktree, today's date.
2. `sdlc-rebase`
3. `sdlc-grill` ✋
4. `sdlc-complexity`
5. Small and unambiguous (risk 0-1, one merge request): go to 8.
6. `sdlc-to-spec` ✋
7. `sdlc-to-tickets` when the spec has several merge requests (a **Parts** list, no sub-issues).
8. One merge request: `sdlc-build-mr`. Several: `sdlc-orchestrate`.
9. `sdlc-confirm-followup` ✋
10. `sdlc-watch-mr`, until each merge request is merged or closed.
11. `sdlc-deploy` ✋
12. **Recap**: `## [recap]` in the memory file, what was deployed and how and why it differs from `[spec]`; tell the User in a few lines.
13. `sdlc-cleanup`
14. `sdlc-cost`

Done when the recap is written, the worktrees removed and the cost saved. The memory file stays as the record.

## Conventions

`../sdlc-conventions/SKILL.md`, **No Linear**. The **memory file** is `~/.herdr/workflows/<slug>.md`: `<slug>` a few words of the request in kebab-case, which is the `<ID>` the steps take. The watchers of `sdlc-watch-mr` and `sdlc-deploy` are the linear mod's CLI (`./install-linear.sh`), which needs `glab` and Herdr's `hc`, not a Linear account.
