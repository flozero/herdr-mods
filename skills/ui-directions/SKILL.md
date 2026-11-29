---
name: ui-directions
description: "Show Florent the visual directions as real screens: the same key screen rendered in three different looks, side by side in the browser, then his pick or a mix."
disable-model-invocation: true
argument-hint: "<slug>"
---

# Visual directions

Conventions: `../sdlc-conventions/SKILL.md`. Use the frontend-design skill when it is listed.

From `## Visual` (the three briefs), `## Form` and `## Context`:

1. **The key screen**: the one that carries the design (the form's main screen), at the platform's main width (1280 for desktop, 390 for mobile), with the real copy (`## Content`, else plausible copy from the grill, never lorem ipsum), in its default state and in one other that shows the look (empty, error, or a dense one).
2. **One sub-agent per direction**, in parallel, fresh context (Opus), given its brief, the key screen's description, the absolute path of the memory file, and "one self-contained HTML file, inline CSS, the tokens as CSS variables, no build, the same layout and copy as the others: only the look differs". Files: `docs/ui/<slug>/directions/<a|b|c>-<name>.html`.
3. **Compare**: `docs/ui/<slug>/directions/index.html` shows them side by side (a frame each, labeled with its name and idea, a link to open it alone). Look at each with the browser tool that is there (the Chrome extension, the built-in browser, Playwright) and fix what is broken (overflow, unreadable text, contrast under 4.5:1), so he judges the look and not the bugs. Screenshots go in the same folder.
4. **Show**: open `index.html` for him (`xdg-open` on Linux, `open` on macOS; no opener: give the path).

✋ He picks one, mixes ("A's palette, C's type"), keeps the project's current look, or asks for others ("again, not like these": redo with the rejected ones named in each brief). Write `## Directions` in the memory file: the pick or the mix, why, and each one left aside in a line. Then redo the **visual** lens for the pick (the full tokens, light and dark, text contrast 4.5:1, type scale, icons, what is new against `## Context`) and replace `## Visual` with it.

Done when the memory file has the chosen direction with its full tokens, and the files are in `docs/ui/<slug>/directions/`.
