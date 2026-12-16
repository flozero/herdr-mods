#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
install_group gitlab-review "gitlab-review gitlab-review-open gitlab-review-current" "sdlc-teach" "$@"
# The code mod (Herdr's editor, which needed the Herdr fork) is gone: VS Code or Zed open the files now.
drop_keys global "cmd-e mod.open:code-pane" "ctrl-alt-c mod.open:code-pane" "cmd-shift-e mod.open:code-open" "ctrl-alt-shift-c mod.open:code-open"
drop_keys terminal "cmd-shift-e mod.open:code-open" "ctrl-alt-shift-c mod.open:code-open"
for m in code code-open code-pane; do
  if [ -d "$dest/mods/$m" ]; then rm -rf "$dest/mods/$m"; echo "  mod $m removed"; fi
done
rm -f "$dest/herdr-mods/keys/code.json" "$dest/herdr-mods/keys/code.linux.json"
