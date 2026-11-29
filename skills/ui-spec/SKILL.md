---
name: ui-spec
description: "The UI spec from the lenses, in the repository: screens with their states and copy, tokens, flows, accessibility, how to build it; checked against the platform before Florent signs."
disable-model-invocation: true
argument-hint: "<slug>"
---

# UI spec

Conventions: `../sdlc-conventions/SKILL.md`.

Write `docs/ui/<slug>/spec.md` in the repository (the repository's own docs folder when it has one). One document someone can build from without having been there:

- **Goal**, **Users and scenarios**, **Not doing**: from the grill.
- **Screens**: per screen, its purpose, layout, components (reused with their path, or new), every state, the final copy, the interactions.
- **Navigation**, when there are several screens.
- **Visual system**: the chosen direction and why, the ones left aside (`## Directions`), then the tokens, each with its value, existing or new.
- **Interaction and motion**, **Content** (voice, languages), **Accessibility**, **Responsive** or window behaviour.
- **References**: what of `## Research` was used, with the links.
- **Build notes**: the files and components to touch or reuse, an order, and what a first merge request would be.
- **Assumptions** Florent has not confirmed.

Check it against the platform before showing it: never web rules on a desktop or mobile app.

- **Web**: keyboard, visible focus, semantic structure, forms, contrast, the responsive widths, performance.
- **Desktop**: window resize and minimum size, panels, menus, shortcuts, selection, density, the OS's conventions.
- **Mobile**: touch targets, thumb reach, safe areas, gestures with a fallback, offline, font scaling, dark mode.

For all: each screen has its empty, loading and error states; each token has a value; each new component is justified against the reused ones; nothing contradicts the decisions of `## Conflicts`; each choice goes back to the grill or a reference.

✋ Change it until Florent says yes. Don't commit it.

Done when the spec is signed off and its path is in the memory file.
