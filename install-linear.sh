#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
install_group linear "linear linear-current linear-open" "" "$@"
# The CLI behind the merge request and pipeline watchers, where the skills call it.
mkdir -p "$dest/herdr-mods"
cp "$here/mods/linear/cli/linear-me.mjs" "$dest/herdr-mods/linear-me.mjs"
echo "  cli -> $dest/herdr-mods/linear-me.mjs"
conf="$HOME/.config/herdr-core/config.toml"
if ! grep -q '^[[:space:]]*draft_wait[[:space:]]*=' "$conf" 2>/dev/null; then
  mkdir -p "$(dirname "$conf")"
  { echo "draft_wait = 3600"; cat "$conf" 2>/dev/null || true; } > "$conf.tmp"
  mv "$conf.tmp" "$conf"
  echo "  draft_wait = 3600 in $conf"
fi
