---
name: ui-lenses
description: "The design lenses of a UI, one fresh sub-agent each: form, visual, then information architecture, interaction, content; wireframes, a conflict check, Florent's choice of direction."
disable-model-invocation: true
argument-hint: "<slug>"
---

# Lenses

Conventions: `../sdlc-conventions/SKILL.md`.

Each lens is a sub-agent in a fresh context, given the absolute path of the memory file (`## Context`, the grill, `## Research`), its lens below, the lenses already done, and "return your section, write nothing, no code". It never asks Florent: what it can't decide goes under **Open** with its recommendation. Sonnet is enough, Opus for the visual lens.

**Form** and **visual** always, in parallel. Then, with the form's screens in hand, the others the grill kept, in parallel.

- **Form**: the screens (name, job, how you get in and out), the layout model and the navigation container, the components (what `## Context` has first, then new ones), responsive behaviour or window sizes, density and how it is scanned.
- **Visual**: **three directions** that really differ, not three palettes of one idea. Each is a brief: a name, the idea in a sentence, color by role (surface, text, accent, state), type, density, shape (radii, elevation), motion tone, and what makes it specific. When the project has a UI, the first is its current language done well and the others leave it in different ways. Not the generic look (a default purple gradient, glass everywhere, everything centered, emoji icons). The full tokens come once Florent has picked, in `ui-directions`.
- **Information architecture** (several screens or a navigation): the sitemap, the hierarchy, the labels, where the key actions are, search, filter and sort.
- **Interaction**: the flow of each scenario; per screen the states (empty, loading, error, success, disabled, partial); feedback, keyboard and focus, touch or hover; motion (what moves, why, how long, reduced motion).
- **Content** (when words carry the design): voice, the labels, buttons, empty and error messages, help text, languages and formats.

Then you:

1. Write each section in the memory file (`## Form`, `## Visual`, …).
2. **Wireframes**: each screen of Form, small, with the excalidraw MCP when it is there (`open_canvas` named `<slug>-wireframes`, `draw`).
3. **Conflicts**: what the lenses disagree on: density against the job, a state with no component, copy longer than its box, motion against accessibility, a visual brief against `## Context` or the job. Settle the obvious ones and write them all under `## Conflicts`.

✋ One numbered round for Florent: the wireframes' name, each unsettled conflict and each **Open**, each with your recommendation. He picks the visual direction on real screens, in `ui-directions`. His answers go in the memory file; a lens whose section changes is redone.

Done when every conflict and Open is settled or dropped by Florent, and the memory file has each lens's section.
