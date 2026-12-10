# code

`./install-code.sh` installs `code` (the editor) and its launchers, `code-pane` (a pane at the right) and `code-open` (a tab).

> **Needs the Herdr fork with the editor language-server API: [flozero/herdr-app](https://github.com/flozero/herdr-app), branch `florentg/editor-lsp-api`.** On a stock Herdr the editor opens without completion, hover, definitions, diagnostics or highlights.

## What it does

Herdr's own editor in a tab, on the focused pane's repository: a file tree (drag its edge to resize it), a file finder, language servers (completion, hover, go to definition, diagnostics), and the branch's changes against its base. A changed file opens as its diff: the whole file with its line numbers and its deleted lines (`−`, on red) between the others, added lines on green. Edit it as any file; deleted lines can't be edited. Outside the changes tab, changed files open plain by default: `± diff` above the file shows their diff there too (kept across restarts). gitlab-review's Herdr editor (`e`) opens it on a merge request's worktree, in the changes view.

Right click in the file tree: **New file**, **New folder**, **Rename / move** (type the new path, `⏎`), **Delete** (click it twice). A file with unsaved edits stops a move or a delete.

In the changes, **Uncommitted** shows only what isn't committed yet (against `HEAD`), **All** the whole branch against its base. A deleted file opens read only, in red, as it was before, with **↶ restore** (`git checkout <base> -- <file>`). The field above the files filters them by a regex on their path (`\.py$`); `!` in front hides the ones it matches instead (`!definitions|fixtures`).

**Graph** shows the history (`git log --graph`, the branch and its base); click a commit to see its diff, click one of its files to open it, `Esc` goes back to the editor.

**Search** finds text in the repository's files with `git grep`, so what `.gitignore` ignores is left out (untracked files are in). Replace the selected match (`Replace`, or `⏎` in the replace field), skip it (`Skip`), or replace them all (`Replace all`).

Search has two tabs. **Text** is the search above. **Symbol** works through the language servers: it takes the symbol under the cursor (`At cursor` takes it again) and lists its real uses, not the same word in a string or another scope; `Rename` renames all of them. Type another name to find a symbol of the project, and click one to use it. A file that had no unsaved edits is saved after its replacement; one that had keeps them unsaved.

Files changed on disk (by an agent, say) reload in the editor when they have no unsaved edits, and the changes refresh from the repository alone; the branch is fetched and the merge request and its threads read again on opening, on a new branch and with `↻`.

A Markdown file (`.md`, `.markdown`, `.mdx`) has a **◧ preview** button beside **⧉ copy** (or `ctrl-shift-v`): the rendered file opens at the right of the editor and follows what you type, unsaved edits included, and where you scroll: the line at the top of the editor is at the top of the preview (that needs the fork's `first_visible_line` and `scroll_to_line`; on a stock Herdr the preview scrolls on its own). A launcher can open it that way with `props` `{ "path": …, "line": …, "preview": true }`. Web links open in the browser, links to other files of the repository in the editor. Each tab keeps its own preview open or closed.

Select lines and comment them; send the comments to the agent working in the repository (or a new one), or publish them on the merge request.

## Keys

| macOS | Linux | |
| --- | --- | --- |
| `cmd-e` | `cmd-e`, or `ctrl-alt-c` | the editor in a pane at the right of the focused one (the one already in the tab, if there is one); back on its pane, the keyboard goes where it was, the editor keeping its cursor |
| `cmd-shift-e` | `cmd-shift-e`, or `ctrl-alt-shift-c` | the editor in a tab (the repository's, if it is open) |

From `keys/code.json` and `keys/code.linux.json`. On Linux, Herdr's keys that the editor needs go to the editor while it has the keyboard (`mod:code`): `ctrl-shift-z` (zoom the pane), `ctrl-shift-k` (picker), `alt-up`, `alt-down` (agents), `ctrl--`, `ctrl-=`, `ctrl-+` (app zoom), `ctrl-alt-s` (Sentry). An install that had `cmd-e` on the tab and `cmd-shift-e` on Excalidraw is moved over, unless you changed those keys. In the editor:

| Key | |
| --- | --- |
| `ctrl-p` | find a file (`↓` `↑` move in the results, `⏎` opens the highlighted one; the keyboard stays in the field, so the search can still be edited; `path:line` or `path:line:column` opens there, and a path that ends a file's path, like Python's `pyro/saturn/…/search.py:221` for `pyro/pyro/saturn/…`, comes first; `ctrl-p` again goes back to the code) |
| `cmd-shift-f`, `ctrl-shift-f` | find and replace in the project (Search; the key again goes back to the code, the search staying open) |
| `cmd-f`, `ctrl-f` | find in the file (`⏎` next, `⇧⏎` previous, `Esc` close; the key again goes back to the code, the bar staying open) |
| `ctrl-b` | show or hide the sidebar |
| `ctrl-shift-g` | switch between files and changes |
| `ctrl-shift-v` | show or hide the Markdown preview (a `.md` file) |
| `ctrl-.` | quick fixes and refactors of the language server at the cursor (`Import …` for a name not imported yet; `↑` `↓`, `⏎`) |
| `ctrl-shift-up`, `ctrl-shift-down` | scroll the hover or the completion's documentation |
| `ctrl-k` | comment the selected lines. On lines you edited since the last commit, it is a suggestion: `⏎` puts your edit in the comment (a `suggestion` block on GitHub and GitLab, "replace these lines with" for the agent) and the file back as committed |
| `ctrl-enter` | send the review to the agent |
| `ctrl-shift-enter` | publish the review on the merge request |
| `ctrl-s` | save |
| `ctrl-w`, middle click on a tab | close the tab (a tab with unsaved changes asks for a second one) |
| `ctrl-z`, `cmd-z` | undo (the mod keeps the history of the real file, in the plain editor, the stacked diff and the split) |
| `ctrl-shift-z`, `cmd-shift-z`, `ctrl-y` | redo |
| `ctrl-d` | select the word under the cursor, then add its next occurrence as one more cursor, as in VS Code (type to change them all) |
| `ctrl-shift-k` | delete the line (every line the selection touches) |
| `ctrl-x` | with nothing selected, cut the line (to the clipboard); with a selection it cuts that, as usual |
| `ctrl-c`, `ctrl-v` | copy the selection, paste (as `cmd-c`, `cmd-v` on macOS) |
| `alt-up`, `alt-down` | move the line, or the selected lines, up or down |
| `ctrl-up`, `ctrl-down` | go up or down 20 lines, the view scrolling as much |
| `ctrl-shift-d` | duplicate the line, or the selected lines, below |
| `f12`, `cmd-click` | go to definition |
| `shift-f12`, right click, `ctrl-click` (macOS), `ctrl-cmd-click` (ctrl + Super + click on Linux, where Super alone moves the window on Omarchy and `ctrl-click` is go to definition) | show where it is used (click a line to go there, `Esc` closes) |
| `ctrl--` | go back to the previous file or place |
| `ctrl-=`, `ctrl-+` | go forward again |
| `ctrl-alt-down`, `ctrl-alt-up` | next, previous change in the file, put in the middle of the editor |
| `ctrl-alt-s` | split or stacked diff: the old version on the left, read only, scrolling with the editor on the right (needs a Herdr with `set_scroll_top`) |
| `ctrl-alt-[` | fold or unfold the block under the cursor (the arrows in the gutter do it too; no folding in the split) |
| `ctrl-alt-m` | show or hide the MR comments in the code (`ctrl-k` on one replies) |
| `ctrl-alt-r`, `ctrl-alt-f` | resolve or reopen, hide or show the MR thread under the cursor (resolved ones start hidden) |
| `ctrl-alt-right`, `ctrl-alt-left` | next, previous tab |
| `ctrl-shift-h` | show the shortcuts; type to search them, by name or by key (`ctrl p` finds ⌃P) |

`keys` in the config changes them.

The line keys work in the editor only: with the keyboard in another field (the finder, a search, a comment) they go to that field. In a changed file's diff they leave the deleted lines and the comments alone: a line can't be deleted or moved across one (`Deleted lines and comments can't be edited`). Each is one undo step.

## Config

`mods/code/config.json` (made from `config.example.json` on install, kept on update):

| Key | Default | |
| --- | --- | --- |
| `agent` | `["claude"]` | the agent the review starts when none works in the repository |
| `agentName` | `"Claude"` | the name shown on messages |
| `keys` | `{}` | `{ "<id>": "<key>" }`, the ids above (`files`, `search`, `find`, `sidebar`, `changes`, `preview`, `comment`, `send`, `publish`, `save`, `close`, `definition`, `references`, `back`, `forward`, `nextTab`, `previousTab`, `selectNext`, `deleteLine`, `cutLine`, `moveLineUp`, `moveLineDown`, `duplicateLine`, `undo`, `redo`, `splitDiff`, `fold`, `shortcuts`) |
| `servers` | `{}` | language server commands, over the built-in ones, by name: `python`, `rust`, `go`, `opentofu`, `typescript`, `vue`, `bash`, `dockerfile`, `compose`, `postgres`, `toml` |
| `fixOnSave` | built in | after each save: `ruff check --fix` then `ruff format` on Python (the repository's `venv`/`.venv` ruff, else the one on the `PATH`), `eslint --fix` on Vue, JavaScript and TypeScript (the closest `node_modules/.bin/eslint`), `rustfmt` on Rust (with the crate's edition and its `rustfmt.toml`); the file reloads with the fixes, the first problem left shows in the footer. `false` turns it off, `{ "<extension>": false }` for one type, `{ "<extension>": [["cmd", "arg", "{file}"]] }` runs your commands instead, from the repository |

## Requirements

- The Herdr fork above.
- `git`, `node` (the language-server bridge); `glab` or `gh` to publish on a merge request.
- Language servers are downloaded on first use into `~/.cache/herdr-code/servers`.
- Docker: `Dockerfile`, `Dockerfile.*`, `*.Dockerfile` and `Containerfile` get completion, hover and diagnostics from `docker-langserver`; Compose files (`compose.y[a]ml`, `docker-compose*.y[a]ml`, `compose.override.yml`, …) from `docker-compose-langserver`, which needs Node 22 or later. The Compose server completes with snippets; the editor has none, so a snippet is inserted as text (its placeholders stay, to be typed over) and indented to the line it lands on. They are installed with the other npm servers the first time such a file opens; a `servers` entry (`dockerfile`, `compose`) runs your own instead.
- SQL: `.sql` files go to [postgres-language-server](https://github.com/supabase-community/postgres-language-server) (Supabase's community project, built on PostgreSQL's own parser), so it is PostgreSQL only. With nothing configured you get syntax errors. For completion of tables, columns and functions (aliases included), hover and errors on names that don't exist, it needs a database: put a `postgres-language-server.jsonc` at the root of the repository (`npx @postgres-language-server/cli init` writes one) and set its `db` (`host`, `port`, `username`, `password`, `database`). Without that file it connects to nothing. The server's migration lints (lock timeouts, several `ALTER TABLE`) are off unless that file turns them on (`"linter": { "enabled": true }`): they warn on every statement of a generated migration. The mod gives it `postgres/postgres-language-server.jsonc` when the repository has none; a file of yours replaces it.
- Rust: `.rs` files go to `rust-analyzer` (the one of the repository's toolchain, added with `rustup component add rust-analyzer rust-src` on first use), on the closest `Cargo.toml`. A completion of a name not imported yet adds its `use` (rust-analyzer's, on resolve). Each save checks the crate with `cargo clippy` (`cargo check` without Clippy) and shows its warnings. Its semantic colours go over the grammar's: types, functions and macros, enum variants and constants, `self`, attributes (needs the fork's `refresh_semantic_tokens`).
- TOML: `.toml` files go to [Tombi](https://tombi-toml.github.io/tombi/) (completion, hover, errors, and the schemas of `Cargo.toml`, `pyproject.toml` and the other known files), installed with the npm servers.
- OpenTofu: `.tf`, `.tofu` and `.tfvars` files go to [tofu-ls](https://github.com/opentofu/tofu-ls) (completion, hover, errors), downloaded on first use. Cmd-click on a module's `source` opens the module, on `var.x`, `local.x` or `module.x` goes to its block, and on `module.x.<output>` goes to the `output` in the module when its source is a local folder (tofu-ls alone needs `tofu init` for that).
- Shell: `.sh`, `.bash`, `.zsh` and any script with a shebang go to `bash-language-server` (completion, hover, definition). Its errors and warnings (`$var` without quotes, a variable never set, …) come from [ShellCheck](https://www.shellcheck.net): the one on your `PATH`, else release 0.11.0, downloaded on first use into `~/.cache/herdr-code/servers/bin` and checked against a pinned checksum. Without ShellCheck you get completion and no errors; a `servers.bash` entry runs your own server instead.
- A file over 1 MiB (a lock file) opens read only: Herdr reads and writes files up to 1 MiB, so the mod reads it with `cat` and can't save it.
- Colours: the editor's grammars colour a file by its name, then its extension: `.env`, `.env.*`, `*.env` and `.envrc` as shell (names, comments, quotes), `.jsonc` and `.json5` as JSON, `.toml`, `Cargo.lock`, `uv.lock`, `poetry.lock` and `Pipfile` as TOML (tables, keys, values), `.tf`, `.tofu`, `.tfvars` and `.hcl` as Terraform (blocks and their labels, attributes, strings and their `${…}`, heredocs, functions, `var.`, `local.`, `module.`), pip's `requirements*.in` and `requirements*.txt` as shell (comments, `-r`), another `.in` as the file it makes (`Makefile.in`, `setup.py.in`), and a `.patch`, `.diff` or `.rej` gets its added, deleted and `@@` lines on green, red and blue. Functions, HTML tags and attributes, object keys and JSON keys, and `{{ … }}` in a template (as JavaScript) have colours of their own. That needs the fork above; a stock Herdr keeps its own.

## Security

- A language server runs as you on the repository you open, through `lsp-bridge.mjs` on `127.0.0.1`, for one connection.
- The SQL server connects to the database named in the repository's `postgres-language-server.jsonc`, with the credentials in it: it reads the schema and checks statements against it. Keep that file to a development database (and out of git if it holds a password).
- ShellCheck is downloaded from its GitHub release and run only if its SHA-256 is the one pinned in `main.js`.
- Review comments go to the agent as its message, with its normal permissions.
