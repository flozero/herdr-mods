---
name: sdlc-conventions
description: "The rules every sdlc-* step follows, whichever workflow runs it: language, the memory file, the commit, Linear writes (or none), going back to a step."
disable-model-invocation: true
---

# Conventions

- A path like `../<name>/SKILL.md` is from this skill's base directory: the steps are its sibling folders in `~/.claude/skills`. A sub-agent gets the absolute path.
- Talk to the user in French, short. Write in Linear and GitLab in English.
- **Memory**: what the running `workflow-*` names: a file (`~/.herdr/workflows/<ID>.md` for an issue, `~/.herdr/workflows/<slug>.md` for a build or an investigation with no issue, `~/.herdr/ideas/<repo>/worktrees/<slug>.md` for an idea, `~/.herdr/ui/<repo>/<slug>.md` for a UI design) or the Linear issue itself (on-call: its description and marked comments). Read it before a step; after it, add what was decided and what the next steps need (a line in the file, or the step's marked comment). It is how a step, a sub-agent or a session after a compaction knows where things are: never rely on the conversation for it.
- **Commit** ✋: leave the changes uncommitted, so the User reviews them in his editor. Tell him the files changed and the commit message, a line each, then wait. Commit only on his go, in a message of his own; what he asks to change, change, then ask again.
- A step does not know which workflow runs it: it reads the memory, does its part, writes its result. The workflow decides the order.
- Every Linear write goes through `sdlc-linear-issue-update`; a step's output on an issue is a comment with its marker, which later steps read back.
- **No Linear** (`workflow-build`, or an investigation without an issue): there is no issue. A step's `<ID>` is the memory file's slug, a marked comment (`[grill]`, `[risk]`, `[spec]`, `[followup]`, `[recap]`) is the same marker as a heading of the memory file (`## [spec]`), and nothing writes to Linear: where a step says to post, add the section; where it says to open an issue, follow its no-Linear line.
