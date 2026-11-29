#!/usr/bin/env bash
# Fetches the Fluent Emoji 3D files named in emoji.json from microsoft/fluentui-emoji (MIT) and writes them at 96px to
# assets/emoji/<name>.png, with the licence and the exact source commit. Run by the UI kit build workflow (the cloud
# build session can't reach GitHub's file hosts). Usage: bash tools/ui-kit/fetch-emoji.sh <repo root>
set -euo pipefail
root="$(cd "${1:-.}" && pwd)"
# Already fetched (SOURCE.txt names the commit): nothing to do, so the committed files only change when emoji.json does.
names="$(node -e 'console.log(Object.keys(require(process.argv[1]).emoji).join(" "))' "$root/tools/ui-kit/emoji.json")"
missing=0; for name in $names; do [ -f "$root/assets/emoji/$name.png" ] || missing=1; done
if [ "$missing" = 0 ] && [ -f "$root/assets/emoji/SOURCE.txt" ]; then echo "assets/emoji is up to date"; exit 0; fi
work="$(mktemp -d)"
git clone --quiet --filter=blob:none --no-checkout --depth 1 https://github.com/microsoft/fluentui-emoji.git "$work/fluent"
cd "$work/fluent"
sha="$(git rev-parse HEAD)"
mkdir -p "$root/assets/emoji"
command -v magick >/dev/null || command -v convert >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq imagemagick >/dev/null; }
resize() { if command -v magick >/dev/null; then magick "$1" -resize 96x96 -strip "$2"; else convert "$1" -resize 96x96 -strip "$2"; fi; }
node -e 'const e=require(process.argv[1]).emoji;for(const [k,v] of Object.entries(e))console.log(k+"\t"+v.join("\t"))' "$root/tools/ui-kit/emoji.json" |
while IFS=$'\t' read -r name rest; do
  found=""
  IFS=$'\t' read -ra folders <<< "$rest"
  for folder in "${folders[@]}"; do
    file="$(git ls-tree -r --name-only HEAD -- "assets/$folder/3D/" | grep -E '_3d\.png$' | head -1 || true)"
    if [ -n "$file" ]; then found="$file"; break; fi
  done
  [ -n "$found" ] || { echo "Not found in fluentui-emoji: ${folders[*]}" >&2; exit 1; }
  git show "HEAD:$found" > "$work/$name.png"
  resize "$work/$name.png" "$root/assets/emoji/$name.png"
  echo "$name.png <- $found"
done
git show HEAD:LICENSE > "$root/assets/emoji/LICENSE.txt"
printf 'Fluent Emoji 3D (MIT, Microsoft): https://github.com/microsoft/fluentui-emoji at %s, sized to 96px by tools/ui-kit/fetch-emoji.sh.\n' "$sha" > "$root/assets/emoji/SOURCE.txt"
rm -rf "$work"
