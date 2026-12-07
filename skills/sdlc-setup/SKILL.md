---
name: sdlc-setup
description: setup user information for different workflows inside ~/.sdlc-config.json
---

# Setup

For each tool present, read the user from it:

| Key | Source |
|---|---|
| `glab` | `glab api user` → `username` |
| `github` | `gh api user --jq .login` |
| `linear` | Linear MCP `whoami` → `email` |

Write them to `~/.sdlc-config.json` following ## Template. If a tool is missing or not logged in, ask the user what to put.

## Template

~/.sdlc-config.json

```json
{
  "glab": "username",
  "github": "username",
  "linear": "email@example.com"
}
```
