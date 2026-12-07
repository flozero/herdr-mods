---
name: sdlc-orchestrate
description: "Several merge requests: one worktree, space and Claude session per sub-issue, talked to with hc; a stack in order, independent ones in parallel."
disable-model-invocation: true
argument-hint: "<ID>"
---

# Orchestrate

Conventions: `../sdlc-conventions/SKILL.md`. Without Linear, a sub-issue is a part of the memory file's **Parts**.

1. Per sub-issue, its own Herdr space with a Claude session, made by New worktree's flow (setup, space, agent): never the Agent tool, never a bare `git worktree add`.
   ```sh
   ~/.config/herdr-app/mods/worktree-sync/cli/request.sh --branch <branch> --name <sub-issue id or part> --model opus --effort <medium|high> <<'EOF'
   <the first message>
   EOF
   ```
   It prints `path=` (the checkout) and `terminal=` (the session's `hc` address). A new branch starts from origin's default branch; in a stack,
   first `git branch <branch> <the branch below>`, then the request checks it out. The first message: the sub-issue id, its part of `[spec]`,
   the memory file's path, "First add `cd <this worktree> && claude --resume <id>` under **Sessions** in the memory file, the id from `printenv CLAUDE_CODE_SESSION_ID`", "Follow <the absolute path of `../sdlc-build-mr/SKILL.md`>",
   and "A question or a merge request proposal: end your turn with it and wait". Write each part's branch,
   path and terminal in the memory file. Effort by risk: `medium` for 0-2, `high` for 3-4.
   A stack: each starts once the one below has its merge request. Independent ones: in parallel.
2. Follow them with `hc wait <terminal>` (it returns when the session stops working) and `hc read <terminal>` (its screen).
3. A session stuck on a question, or with a merge request proposal to validate (`sdlc-create-mr`): ✋ ask the user, send the answer back with `hc send <terminal> "<answer>"`. A session never opens its merge request before the user validated the proposal. The user may answer in its space himself: read it before asking.

Done when every sub-issue has its merge request, and the user has one line per merge request: link, risk, confidence.
