#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
[ $# -eq 0 ] || { echo "usage: $0" >&2; exit 2; }
echo linear
mkdir -p "$dest/herdr-mods"
cp "$here/mods/linear/cli/linear-me.mjs" "$dest/herdr-mods/linear-me.mjs"
echo "  cli -> $dest/herdr-mods/linear-me.mjs"
drop_keys global "cmd-i mod.open:linear-current" "ctrl-shift-i mod.open:linear-current" "cmd-shift-i mod.open:linear-open" "ctrl-alt-i mod.open:linear-open"
drop_keys mod:linear "cmd-r linear.refresh" "ctrl-r linear.refresh"
for m in linear linear-current linear-open; do
  if [ -d "$dest/mods/$m" ]; then rm -rf "$dest/mods/$m"; echo "  mod $m removed"; fi
done
rm -f "$dest/herdr-mods/keys/linear.json" "$dest/herdr-mods/keys/linear.linux.json"
conf="$HOME/.config/herdr-core/config.toml"
if ! grep -q '^[[:space:]]*draft_wait[[:space:]]*=' "$conf" 2>/dev/null; then
  mkdir -p "$(dirname "$conf")"
  { echo "draft_wait = 3600"; cat "$conf" 2>/dev/null || true; } > "$conf.tmp"
  mv "$conf.tmp" "$conf"
  echo "  draft_wait = 3600 in $conf"
fi
