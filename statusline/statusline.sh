#!/bin/sh
# Claude Code status line.
#
# Renders:
#   <session-id> | <model> <effort> [| sandboxed] | <context slider> | cached:<n> | <cwd>@<branch> <+adds -dels>
# The sandbox segment appears only when the session runs sandboxed.
#
# Installed by ./install-skills.sh; wire it in ~/.claude/settings.json:
#   "statusLine": {
#     "type": "command",
#     "command": "sh ~/.claude/statusline.sh",
#     "refreshInterval": 5
#   }
#
# Requires: jq, awk, git (git is optional; the branch segment is skipped without it).

input=$(cat)

# --- fields from stdin -------------------------------------------------------
# Single jq call: the status line re-runs often, so keep the process count low.
# @sh quotes every value, so empty fields stay empty instead of shifting.
if command -v jq >/dev/null 2>&1; then
  eval "$(printf '%s' "$input" | jq -r '@sh "
    session_id=\(.session_id // "")
    model=\(.model.display_name // "")
    effort=\(.effort.level // "")
    cached=\(.context_window.current_usage.cache_read_input_tokens // 0)
    cwd=\(.cwd // "")
    size=\(.context_window.context_window_size // "")
    toks=\(.context_window.total_input_tokens // "")
    used_pct=\(.context_window.used_percentage // "")
    remaining_pct=\(.context_window.remaining_percentage // "")
  "' 2>/dev/null)"
fi
[ -z "${session_id+x}" ] && { printf '\n'; exit 0; }

is_num() { case "$1" in '' | *[!0-9]*) return 1 ;; *) return 0 ;; esac; }

# Context fill % computed from the REAL window size (e.g. 1M), so the bar never
# assumes a fixed 200k. Falls back to the reported percentage when the token
# counts or the window size are unavailable.
if is_num "$size" && is_num "$toks" && [ "$size" -gt 0 ]; then
  used=$(awk -v t="$toks" -v s="$size" 'BEGIN{ p=int(t/s*100+0.5); if(p<0)p=0; if(p>100)p=100; print p }')
elif is_num "$used_pct"; then
  used=$used_pct
elif is_num "$remaining_pct"; then
  used=$((100 - remaining_pct))
else
  used=0
fi

# --- ANSI colors -------------------------------------------------------------
reset='\033[0m'
cyan='\033[36m'        # model
gray='\033[90m'        # context bar, cwd, separators
brightGreen='\033[92m' # cached tokens
magenta='\033[35m'     # git branch
yellow='\033[33m'      # git changes
brightRed='\033[91m'   # sandbox state

sep="${gray} | ${reset}"

# --- sandbox state -----------------------------------------------------------
# The stdin payload carries no sandbox field, so read it from the environment:
# Claude Code marks sandboxed command execution with IS_SANDBOX=1 (and the
# internal CLAUDE_CODE_SANDBOXED). Absent means the session runs unsandboxed.
sandbox=""
if [ "$IS_SANDBOX" = "1" ] || [ "$CLAUDE_CODE_SANDBOXED" = "1" ] || [ "$CLAUDE_CODE_SANDBOXED" = "true" ]; then
  sandbox="sandboxed"
fi

# --- context bar (slider style) ----------------------------------------------
width=10
filled=$(awk -v u="$used" -v w="$width" 'BEGIN{
  f = int(u / 100 * w + 0.5);
  if (f < 0) f = 0; if (f > w - 1) f = w - 1;
  print f
}')
bar=""
i=0
while [ "$i" -lt "$width" ]; do
  if [ "$i" -eq "$filled" ]; then
    bar="${bar}●"
  elif [ "$i" -lt "$filled" ]; then
    bar="${bar}━"
  else
    bar="${bar}─"
  fi
  i=$((i + 1))
done

# --- cached tokens (human readable) ------------------------------------------
cached_h=$(awk -v n="$cached" 'BEGIN{
  if (n >= 1000000) { printf "%.1fM", n / 1000000 }
  else if (n >= 1000) { printf "%.1fk", n / 1000 }
  else { printf "%d", n }
}')

# --- git branch + changes ----------------------------------------------------
branch=""
changes=""
if [ -n "$cwd" ] && command -v git >/dev/null 2>&1; then
  branch=$(git -C "$cwd" symbolic-ref --quiet --short HEAD 2>/dev/null)
  if [ -z "$branch" ]; then
    sha=$(git -C "$cwd" rev-parse --short=8 HEAD 2>/dev/null)
    [ -n "$sha" ] && branch="$sha"
  fi
  if [ -n "$branch" ]; then
    sums=$( { git -C "$cwd" diff --numstat 2>/dev/null
              git -C "$cwd" diff --cached --numstat 2>/dev/null
            } | awk '{ if ($1 != "-") a += $1; if ($2 != "-") d += $2 } END { printf "%d %d", a + 0, d + 0 }')
    add=${sums% *}
    del=${sums#* }
    if [ "$add" -gt 0 ] || [ "$del" -gt 0 ]; then
      changes="+${add} -${del}"
    fi
  fi
fi

# --- assemble ----------------------------------------------------------------
sid=$(printf '%s' "$session_id" | cut -c1-8)

out="${sid}"
out="${out}${sep}${cyan}${model}${reset}"
[ -n "$effort" ] && out="${out} ${effort}"
[ -n "$sandbox" ] && out="${out}${sep}${brightRed}${sandbox}${reset}"
out="${out}${sep}${gray}${bar} ${used}%${reset}"
out="${out}${sep}${brightGreen}cached:${cached_h}${reset}"
if [ -n "$branch" ]; then
  short_cwd=$(printf '%s' "$cwd" | sed "s|^${HOME}|~|")
  out="${out}${sep}${gray}${short_cwd}${reset}${magenta}@${branch}${reset}"
  [ -n "$changes" ] && out="${out} ${yellow}${changes}${reset}"
fi

printf "%b\n" "$out"
