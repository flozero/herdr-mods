#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
retarget_keys global "cmd-e mod.open:code-open mod.open:code-pane" "ctrl-alt-c mod.open:code-open mod.open:code-pane" "cmd-shift-e mod.open:excalidraw mod.open:code-open"
retarget_keys terminal "cmd-shift-e mod.open:excalidraw mod.open:code-open"
install_group code "code code-open code-pane" "" "$@"
