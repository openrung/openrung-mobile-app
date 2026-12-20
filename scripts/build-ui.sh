#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Run from desktop/mobile-app with both npm lockfiles installed.
set -euo pipefail
out="$(mkdir -p "$1" && cd "$1" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
case "$(uname)" in
  Darwin) compiler=osx-bin ;;
  Linux) compiler=linux64-bin ;;
  *) echo "Use a macOS or Linux builder" >&2; exit 1 ;;
esac
pack() {
  rm -f "$out/$1.zip"
  (cd "$2" && zip -q -X -D -r "$out/$1.zip" .)
}
for platform in ios android; do
  mkdir "$tmp/$platform"
  node_modules/.bin/react-native bundle --platform "$platform" --dev false \
    --entry-file index.js --bundle-output "$tmp/index.js" --assets-dest "$tmp/$platform"
  "node_modules/hermes-compiler/hermesc/$compiler/hermesc" -O -w -emit-binary \
    -out "$tmp/$platform/bundle.hbc" "$tmp/index.js"
  pack "$platform" "$tmp/$platform"
done
npm --prefix ../frontend run build
pack desktop ../frontend/dist
