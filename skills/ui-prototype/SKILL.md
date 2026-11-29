---
name: ui-prototype
description: "A static HTML prototype of the spec, one key screen or the main flow, with the real copy and every state reachable, looked at in a browser."
disable-model-invocation: true
argument-hint: "<slug> [screen]"
---

# Prototype

Conventions: `../sdlc-conventions/SKILL.md`. Use the frontend-design skill when it is listed.

From `docs/ui/<slug>/spec.md` only: it is the source of truth.

1. Files in `docs/ui/<slug>/prototype/`, starting from the chosen direction's file in `directions/` for the key screen: plain HTML, CSS and a little JavaScript, no build, no dependency but a font or an icon set the spec names. The tokens go in as CSS variables named as in the spec; the copy is the spec's, never lorem ipsum.
2. Every state of a screen is reachable: a switcher, or `?state=empty`. Responsive for the widths the spec names; light and dark when it has both.
3. Look at it: open `index.html` and take a screenshot with the browser tool that is there (the Chrome extension, the built-in browser, Playwright), at each width and state; fix overflow, contrast, spacing, hierarchy. No browser tool: say so and give Florent the path to open.
4. What the prototype shows is wrong in the spec: change the spec and say it in one line; never the other way round.

✋ Show the screenshots' paths (or the file) and change it until Florent says yes.

Done when it opens without console errors, matches the spec, and its path is in the memory file.
