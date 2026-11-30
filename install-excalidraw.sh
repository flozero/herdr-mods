#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
drop_keys global "cmd-shift-e mod.open:excalidraw"
drop_keys terminal "cmd-shift-e mod.open:excalidraw"
install_group excalidraw "excalidraw" "" "$@"
