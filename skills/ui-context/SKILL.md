---
name: ui-context
description: "The UI a project has today: stack, design tokens, components, patterns, the screens nearest the new one, constraints. Use before designing UI in a repo."
disable-model-invocation: true
argument-hint: "<slug>"
---

# The UI today

Conventions: `../sdlc-conventions/SKILL.md`.

Read the memory file, then the repository (a sub-agent when it is big):

- **Stack and platform**: the framework, the styling (Tailwind, CSS modules, a UI kit, GPUI…), the target platform and its input (mouse, touch, keyboard).
- **Design language**: where the tokens live (a Tailwind config, CSS variables, a theme file, a `DESIGN.md`) and what they are: colors, type scale, spacing, radii, shadows, dark mode, icons.
- **Components**: the library and the project's own, with paths and what they cover: what the new UI can reuse as is.
- **Patterns**: how existing screens do layout, navigation, forms, tables, empty and error states; the repository's rules (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`).
- **Nearest screens**: the two or three closest to the request: their paths, and a screenshot of each when the app starts without effort (the `run` skill when it is listed). Name the files, don't paste them.
- **Constraints**: accessibility, languages, browsers or OS, performance.
- **No UI yet** (a new project): say so; the visual lens starts from nothing.

Done when `## Context` of the memory file has these, each with its paths, in about twenty lines, and Florent has the five that matter.
