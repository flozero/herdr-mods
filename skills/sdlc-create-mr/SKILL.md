---
name: sdlc-create-mr
description: "Open the merge request: an Excalidraw schema as PNG, the Linear ref when there is one, risk, confidence, claude --resume; the User validates what it will say before it is written, then the result."
disable-model-invocation: true
argument-hint: "<ID>"
---

# Merge request

Conventions: `../sdlc-conventions/SKILL.md`. Follow `../sdlc-florent-tone/SKILL.md`.

1. ✋ **Proposal**, before drawing or writing anything: say in a short list what the merge request will say: its title, the one to three lines of what changes and why, the risk and the confidence with why, the check, and what the schema will show. Wait for the User: he validates, changes or drops lines. Nothing is drawn or written until he says go. What he changes gives a rule for the tone skill's **Learned**.
2. **Schema**, as validated: draw what changed with the excalidraw MCP (`open_canvas` named `<ID>-mr`, `draw`): before and after, a flow, a call tree or files, small. `export_png`, then Read the PNG.
3. **Description**, from the validated proposal only, the repository's template first when it has one (`.gitlab/merge_request_templates/`), then (without Linear, leave out the first line):

```markdown
<Linear issue link>

![schema](<uploaded PNG>)

<one to three lines: what changes and why>

**Risk:** <dot and level> · **Confidence:** <level>, <why>
**Check:** <how to see it works>

Resume the session: `claude --resume <the id from printenv CLAUDE_CODE_SESSION_ID>`
```

Save it to `~/.herdr/workflows/<ID>-description.md`.
4. ✋ Show the PNG and the description; change them until the User stands behind every line. Always, even for a trivial change.
5. `git push -u --force-with-lease origin <branch>`; upload the PNG (`glab api -X POST "projects/<group%2Fproject>/uploads" -F "file=@<png>"`; its `markdown` replaces the image link); `glab mr create --draft --title "<what changes>" --description "$(cat <file>)" --target-branch <base> --label "risk::<N>" --yes`, or `glab mr update` when it exists. Risk 3-4 stays a draft for a human review: say so.

Done when the User validated the proposal and the result, and the merge request shows the schema and the description, and its link is in the memory file.
