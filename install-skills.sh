#!/bin/sh
set -eu
. "$(dirname "$0")/lib/common.sh"
[ $# -eq 0 ] || { echo "usage: $0" >&2; exit 2; }
echo skills
for s in "$here"/skills/*/; do install_skill "$(basename "$s")"; done
# A skill this repo installed and no longer ships goes, unless it was edited since.
for dir in "$skills"/*/; do
  name=$(basename "$dir")
  [ -f "$dir/.herdr-mods" ] && [ ! -d "$here/skills/$name" ] || continue
  if [ "$(cksum < "$dir/SKILL.md")" = "$(cat "$dir/.herdr-mods")" ]; then
    rm -rf "$dir"
    echo "  skill $name removed (no longer in this repo)"
  else
    echo "  skill $name kept as you edited it: $dir/SKILL.md (no longer in this repo)"
  fi
done
# The compaction hooks (wired in ~/.claude/settings.json, see skills/README.md).
hooks="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/hooks"
mkdir -p "$hooks"
for h in "$here"/hooks/*.sh; do cp "$h" "$hooks/$(basename "$h")"; echo "  hook $(basename "$h") -> $hooks/$(basename "$h")"; done
# The status line (wired in ~/.claude/settings.json, see skills/README.md).
cp "$here/statusline/statusline.sh" "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/statusline.sh"
echo "  statusline.sh -> ${CLAUDE_CONFIG_DIR:-$HOME/.claude}/statusline.sh"
# florent.md, how Florent talks and writes: a link, so a Learned line lands in this repo.
claude="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
ln -sfn "$here/florent/florent.md" "$claude/florent.md"
echo "  florent.md -> $claude/florent.md (link)"
# Read by every session through ~/.claude/CLAUDE.md.
grep -qxF '@~/.claude/florent.md' "$claude/CLAUDE.md" 2>/dev/null || {
  echo '@~/.claude/florent.md' >> "$claude/CLAUDE.md"
  echo "  CLAUDE.md imports florent.md"
}
