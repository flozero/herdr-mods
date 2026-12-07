---
name: sdlc-to-tickets
description: "One Linear sub-issue per merge request of [spec], or a Parts list in the memory file without Linear."
disable-model-invocation: true
argument-hint: "<ID>"
---

# Sub-issues

Conventions: `../sdlc-conventions/SKILL.md`.

Per merge request of `[spec]`, with `sdlc-linear-issue-update`: a sub-issue of `<ID>` with the merge request's title, its part of the spec (goal, criteria, files) as description, its risk label, assigned to the user.

Without Linear there are no sub-issues: write the same fields as a numbered **Parts** list in the memory file; a part's id is `<ID>-<n>` and its branch the current branch's name plus `-<n>`.

Done when each sub-issue's (or part's) id, branch (`gitBranchName`) and what it waits for are in the memory file.
