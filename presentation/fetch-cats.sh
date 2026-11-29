#!/bin/sh
# Downloads the deck's cat GIFs from Giphy into cats/, so the talk works without a network.
set -eu
cd "$(dirname "$0")"
mkdir -p cats
for id in $(grep -o 'data-cat="[^"]*"' index.html | cut -d'"' -f2 | sort -u); do
  [ -s "cats/$id.gif" ] && continue
  curl -fsSL --max-time 60 -o "cats/$id.gif" "https://media.giphy.com/media/$id/giphy.gif" && echo "cats/$id.gif"
done
