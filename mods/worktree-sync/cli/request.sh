#!/bin/sh
# New worktree from an agent, the same flow as the dialog: setup, space, the agent with the first message.
#   request.sh --branch <branch> [--name <space name>] [--model <claude model>] [--effort <low|medium|high|xhigh|max>] [--from <folder in the repo>] < first-message
# Prints path=<checkout> and terminal=<hc address of the agent>. Needs Herdr open in the my-main layout.
set -eu

branch="" name="" model="" effort="" from="$PWD"
while [ $# -gt 0 ]; do
  case "$1" in
    --branch) branch=$2; shift 2 ;;
    --name) name=$2; shift 2 ;;
    --model) model=$2; shift 2 ;;
    --effort) effort=$2; shift 2 ;;
    --from) from=$2; shift 2 ;;
    *) echo "usage: $0 --branch <branch> [--name <space name>] [--model <model>] [--effort <level>] [--from <folder>] < first-message" >&2; exit 2 ;;
  esac
done
[ -n "$branch" ] || { echo "--branch is required" >&2; exit 2; }
from=$(cd "$from" && pwd)

dir="${HERDR_APP_HOME:-$HOME/.config/herdr-app}/data/worktree-requests"
mkdir -p "$dir"
id="$(date +%s)-$$"

python3 -I -c '
import json, sys
folder, branch, name, model, effort, out = sys.argv[1:]
request = {"folder": folder, "branch": branch, "name": name, "message": sys.stdin.read()}
if model or effort:
    request["argv"] = ["claude"] + (["--model", model] if model else []) + (["--effort", effort] if effort else [])
with open(out, "w") as f:
    json.dump(request, f)
' "$from" "$branch" "$name" "$model" "$effort" "$dir/$id.tmp"
mv "$dir/$id.tmp" "$dir/$id.request.json"

# worktree-sync takes it within 2 s, then the dialog creates it; 11 min covers its own 10.
i=0
while :; do
  if [ -f "$dir/$id.done.json" ]; then break; fi
  if [ -f "$dir/$id.error.json" ]; then
    python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["error"], file=sys.stderr)' "$dir/$id.error.json"
    rm -f "$dir/$id.error.json"
    exit 1
  fi
  i=$((i + 1))
  if [ "$i" -eq 15 ] && [ -f "$dir/$id.request.json" ]; then
    rm -f "$dir/$id.request.json"
    echo "Nobody took the request: is Herdr open in the my-main layout (worktree-sync)?" >&2
    exit 1
  fi
  if [ "$i" -gt 660 ]; then echo "No answer from worktree-sync after 11 minutes." >&2; exit 1; fi
  sleep 1
done
path=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["path"])' "$dir/$id.done.json")
rm -f "$dir/$id.done.json"
echo "path=$path"

# The agent starts after the setup: wait for it in the checkout.
i=0
while :; do
  t=$(hc ls --json | python3 -I -c '
import json, sys
path = sys.argv[1]
for t in json.load(sys.stdin).get("terminals", []):
    if t.get("state") == "live" and t.get("cwd") == path and t.get("agent") not in (None, "", "zsh", "bash", "sh", "fish", "nu"):
        print(t["address"]); break
' "$path")
  if [ -n "$t" ]; then echo "terminal=$t"; exit 0; fi
  i=$((i + 1))
  if [ "$i" -gt 600 ]; then echo "The space is there but no agent started in $path after 10 minutes (the setup may have failed)." >&2; exit 1; fi
  sleep 1
done
