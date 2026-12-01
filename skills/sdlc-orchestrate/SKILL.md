---
name: sdlc-orchestrate
description: "Several merge requests: one worktree and one sub-agent per sub-issue; a stack in order, independent ones in parallel."
disable-model-invocation: true
argument-hint: "<ID>"
---

# Orchestrate

Conventions: `../sdlc-conventions/SKILL.md`. Without Linear, a sub-issue is a part of the memory file's **Parts**.

1. Per sub-issue, a worktree: `git worktree add --no-track -b <branch> <dir>/<branch slug> <base>`. The base is origin's default branch, or the branch below in a stack; `<dir>` is `worktrees.directory` in `~/.config/herdr-app/settings.json`, else `~/.herdr/worktrees/<repo>`.
2. Per sub-issue, a sub-agent in its worktree, given the sub-issue id, its part of `[spec]`, the memory file's path, and "Follow <the absolute path of `../sdlc-build-mr/SKILL.md`>". Model by risk: Sonnet for 0-2, Opus for 3-4. A stack: each starts once the one below has its merge request. Independent ones: in parallel.
3. A sub-agent stuck on a question, or with a merge request proposal to validate (`sdlc-create-mr`): ✋ ask Florent, send the answer back. A sub-agent never opens its merge request before Florent validated the proposal.

Done when every sub-issue has its merge request, and Florent has one line per merge request: link, risk, confidence.
