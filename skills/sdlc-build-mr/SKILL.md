---
name: sdlc-build-mr
description: "One merge request from its part of [spec]: code, review, build-lint-test, rebase, create the merge request."
disable-model-invocation: true
argument-hint: "<ID or sub-issue ID>"
---

# Build one merge request

Conventions: `../sdlc-conventions/SKILL.md`.

In order: `sdlc-code`, `sdlc-review`, build-lint-test (below), `sdlc-rebase`, `sdlc-create-mr`. What review or build-lint-test finds goes back to `sdlc-code`, then through them again.

## Build, lint, test

Run locally what the CI runs for these changes (`.gitlab-ci.yml`, `.github/workflows/`, `Makefile`, `package.json`, `pyproject.toml`): build, linters and formatters, type checker, the whole test suite. A failure from this change goes back to `sdlc-code`; one that fails on the default branch too is noted, not fixed. Done when each command passes, or fails on the default branch too, and its result is a line in the memory file.

Done when the merge request is open and its link is in the memory file.
