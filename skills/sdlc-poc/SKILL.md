---
name: sdlc-poc
description: "A throwaway proof of concept that answers the chosen option's doubt, in its own worktree, without a merge request."
disable-model-invocation: true
argument-hint: "<ID or idea slug>"
---

# Proof of concept

Conventions: `../sdlc-conventions/SKILL.md`.

1. Write the **question** it answers ("does X hold under Y", "what does Z cost") and the **limit** (a time or a size) in the memory file, and get User's yes.
2. Where it runs. Already in a worktree on a `poc/…` branch (made by New worktree): use it, and write its path in the memory file. Otherwise make one, a branch `poc/<slug>` from the default branch, with its own space and Claude session:
   ```sh
   ~/.config/herdr-app/mods/worktree-sync/cli/request.sh --branch poc/<slug> --name poc-<slug> <<'EOF'
   <the first message: the question, the limit, "Follow <the absolute path of this skill>", the memory file's path>
   EOF
   ```
   It prints `path=` and `terminal=`: write both in the memory file.
3. Build only what answers the question: no tests beyond that, no cleanup, no merge request, never pushed. Each piece that works: ✋ **Commit** (conventions), so the branch keeps it.
4. Past the limit: stop and tell the User where it stands.

Done when the memory file has the answer (yes, no, or what it costs), what surprised you, and the branch; the User has the answer in three lines. Then remove only a worktree this skill made: close its space (`hc kill <terminal>`) and `git worktree remove` (the branch stays); the one the User opened himself stays.
