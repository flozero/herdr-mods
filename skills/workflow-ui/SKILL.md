---
name: workflow-ui
description: "Design a UI from an idea to a spec Florent signs off, and a prototype when it helps: the project's UI today, grill, references, form, visual, IA, interaction and content lenses, three visual directions rendered side by side, spec, prototype. Use when Florent wants to design or redesign a screen, a feature or a product's UI, in any repo."
argument-hint: "<the screen, feature or product to design>"
---

# Design a UI

After pi-ui-workflow (github.com/RexYoung000/pi-ui-workflow, MIT), for any of Florent's projects: it starts from the UI the project already has. Each step is a skill: Read its `../<name>/SKILL.md` (from this skill's base directory) and follow it. Go on by yourself; at ✋ stop until Florent says yes.

1. **Capture**: the memory file (below): the request in Florent's words, the repo, the platform (web, mobile, desktop, a Herdr mod, a deck…), today's date.
2. `ui-context`
3. `sdlc-grill` ✋ For a UI its design tree also covers: who uses it and the scenarios, what of the current UI stays, how finished it must be (a sketch or production), accessibility and languages. Its last round asks which lenses apply: form and visual always, information architecture with several screens, interaction when there are states or flows, content when words carry the design.
4. `ui-research`
5. `ui-lenses` ✋
6. `ui-directions` ✋ Three looks of the key screen, side by side in the browser: he picks one or mixes.
7. `ui-spec` ✋
8. ✋ Prototype: the chosen direction's key screen made complete (recommended), the main flow, or none. Then `ui-prototype`.
9. **Hand off**: tell Florent the spec (and the prototype) are ready and offer to build it: New worktree with "Use the workflow-build skill." and the spec's path. Don't start it.
10. `sdlc-cost` (`ui:<slug>`).

Done when `docs/ui/<slug>/spec.md` is signed off, the prototype (if any) opens, and the cost is saved. The memory file stays: its sections are what a rerun starts from.

**Rerun**: Florent asks to redo one part (the visuals, the interactions, the spec only): write what he asks in the memory file, redo that lens or step with the other sections as they are, then `ui-spec` again, and tell him what changed.

## Conventions

`../sdlc-conventions/SKILL.md`. The **memory file** is `~/.herdr/ui/<repo>/<slug>.md`: `<repo>` the repository's folder name (the current folder's when it is not one), `<slug>` a few words of the request in kebab-case, which is the `<slug>` of the steps. Its sections: `## Context`, the grill's summary, `## Research`, one per lens, `## Conflicts`, `## Directions`. The deliverables go in the repository, `docs/ui/<slug>/`: don't commit them.
