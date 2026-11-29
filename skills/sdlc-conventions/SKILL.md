---
name: sdlc-conventions
description: "The rules every sdlc-* and ui-* step follows, whichever workflow runs it: language, the memory file, Linear writes (or none), going back to a step."
disable-model-invocation: true
---

# Conventions

- A path like `../<name>/SKILL.md` is from this skill's base directory: the steps are its sibling folders in `~/.claude/skills`. A sub-agent gets the absolute path.
- Talk to Florent in French, short. Write in Linear and GitLab in English.
- **Memory**: what the running `workflow-*` names: a file (`~/.herdr/workflows/<ID>.md` for an issue, `~/.herdr/workflows/<slug>.md` for a build or an investigation with no issue, `~/.herdr/ideas/<repo>/worktrees/<slug>.md` for an idea, `~/.herdr/ui/<repo>/<slug>.md` for a UI design) or the Linear issue itself (on-call: its description and marked comments). Read it before a step; after it, add what was decided and what the next steps need (a line in the file, or the step's marked comment). It is how a step, a sub-agent or a session after a compaction knows where things are: never rely on the conversation for it.
- A step does not know which workflow runs it: it reads the memory, does its part, writes its result. The workflow decides the order.
- Sentry only reads, but for `sdlc-sentry-link`: it links a Sentry issue to its Linear issue.
- Every Linear write goes through `sdlc-linear-issue-update`; a step's output on an issue is a comment with its marker, which later steps read back.
- **No Linear** (`workflow-build`, `workflow-investigate` without an issue): there is no issue. A step's `<ID>` is the memory file's slug, a marked comment (`[grill]`, `[risk]`, `[spec]`, `[followup]`, `[recap]`) is the same marker as a heading of the memory file (`## [spec]`), and nothing writes to Linear: where a step says to post, add the section; where it says to open an issue, follow its no-Linear line.
- When Florent sends you back to a step, write his comment in the memory file and start again from that step.
