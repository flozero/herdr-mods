---
name: sdlc-cost
description: "What an issue's, an idea's or a build's agent sessions cost, saved per day and per issue, idea or build in ~/dev/costs/<year>/<month>/agent-costs.json."
disable-model-invocation: true
argument-hint: "<ID, idea slug or build slug>"
---

# Cost

Conventions: `../sdlc-conventions/SKILL.md`.

1. Sessions: this one (`$CLAUDE_CODE_SESSION_ID`), its sub-agents, and every `claude --resume` id in the memory file and the merge request descriptions. Transcripts: `~/.claude/projects/*/<id>.jsonl`; sub-agents under `~/.claude/projects/*/<id>/subagents/`.
2. Sum each assistant message's `message.usage` (input, output, cache write, cache read) per model; price it with Anthropic's current pricing page, not memory.
3. Merge into `~/dev/costs/<year>/<month>/agent-costs.json`: read it just before writing, write a temporary file, move it over. A session already in `sessions` is not counted again.

```json
{ "sessions": ["<id>"], "days": { "2026-11-27": { "usd": 0, "tokens": { "input": 0, "output": 0, "cacheWrite": 0, "cacheRead": 0 }, "issues": { "<ID, idea:slug or build:slug>": 0 } } } }
```

Done when the file has today's line and Florent has the total of the issue (idea, build) and today's.
