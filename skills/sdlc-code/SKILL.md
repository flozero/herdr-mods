---
name: sdlc-code
description: "Implement the spec's part, asking only for the tests and the commit: tracer bullet, tests proposed then validated by the User, deviations and out-of-scope findings written down instead of asked."
disable-model-invocation: true
argument-hint: "<ID>"
---

# Code

The spec is agreed: ask the User nothing but the tests and the commit. Follow `../sdlc-florent-style/SKILL.md`.

1. A tracer bullet first: the thinnest path through every layer the change touches, then widen it.
2. ✋ **Tests proposal**, before writing any test: a short list, one line per test: the behavior it checks (from the acceptance criteria), its kind (unit, integration, e2e) and where it goes (file, framework, the format: one case or a table of cases). What needs no test says how it is checked instead (a look, a command). Wait for the User: he validates, changes or drops lines. No test is written until he says go, and only the validated ones.
3. The validated tests first where there is a seam: red, green, next. Type checker and the single test files as you go.
4. The spec doesn't fit the code: the smallest change that keeps its intent, written under **Deviations** in the memory file. Something out of scope: under **Follow-ups**, not done.
5. ✋ **Commit** (`../sdlc-conventions/SKILL.md`). Don't push.

Done when every acceptance criterion of this merge request has a passing validated test or a check, and it is committed after the User's go.
