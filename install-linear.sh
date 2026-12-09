#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
install_group linear "linear linear-current linear-open" "" "$@"
conf="$HOME/.config/herdr-core/config.toml"
if ! grep -q '^[[:space:]]*draft_wait[[:space:]]*=' "$conf" 2>/dev/null; then
  mkdir -p "$(dirname "$conf")"
  { echo "draft_wait = 3600"; cat "$conf" 2>/dev/null || true; } > "$conf.tmp"
  mv "$conf.tmp" "$conf"
  echo "  draft_wait = 3600 in $conf"
fi
