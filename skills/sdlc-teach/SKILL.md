---
name: sdlc-teach
description: Teach about a  Pull request on (GitLab, with glab) or (GitHub, with gh) or board ticket or any subjct asked in short lessons, with a drawing of its flow; read-only. The idea is to learn the concept or problem.
disable-model-invocation: true
---

# How to teach

Explain In French, in this terminal. You teach, you don't change: no edits, except the rebase below, which stays local.

## GitLab or GitHub

A URL says which. Otherwise `git remote get-url origin`: `github.com` is GitHub, anything else GitLab.

| | GitLab (`glab`) | GitHub (`gh`) |
|---|---|---|
| description, comments | `glab mr view <n> --comments` | `gh pr view <n> --comments` |
| diff | `glab mr diff <n>` | `gh pr diff <n>` |
| commits | `glab api projects/:id/merge_requests/<n>/commits` | `gh pr view <n> --json commits` |
| review comments on lines | `glab api projects/:id/merge_requests/<n>/discussions` | `gh api repos/{owner}/{repo}/pulls/<n>/comments` |

When the CLI is missing or not logged in, say which command to run (`glab auth login`, `gh auth login`) and stop.

Before the lessons, bring the branch up to date: check it out (`glab mr checkout <n>`, `gh pr checkout <n>`) when the working tree is clean, then rebase it with `../sdlc-rebase/SKILL.md`. Never pushed. A conflict: `git rebase --abort`, say which files, and teach from the branch as it is.

## Any other subjects

The user wants to have documentations links. We don't assume something. You validate that the informations is up to date.

## How to make The lessons

Prepare few lessons if necessary depending on how complex the problem is.

It should always answer
- Global idea of the problem
- How to get there in terms of knowlege. For example "In rust, you need to know those concepts to understand"
- Contains schemas if needed but only for complexe problems do without otherwise.

Each lesson is short: it fits on one screen and teaches one idea. Name the domain terms the first time they appear, in one line each.

## The end

When the user says it has understand everything.
