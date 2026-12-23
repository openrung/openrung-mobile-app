#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds, signs and publishes one UI release from the operator's machine
# (docs/UPDATE_MANIFEST.md#ui-updates). The signing seed never goes to CI.
#
# Run from desktop/mobile-app in an openrung checkout at the target desktop
# release tag, with this checkout at the mobile store release plus the
# presentation change, pushed to GitHub.
set -euo pipefail
unset OPENRUNG_UI_SIGNING_SEED_B64 # Never pass a legacy export to build tools.
repo=openrung/openrung-mobile-app
fail() { echo "error: $*" >&2; exit 1; }

version="$(node -p "require('./package.json').version")"
commit="$(git rev-parse HEAD)"
dirty="$(git status --porcelain)"
[ -z "$dirty" ] || fail "uncommitted changes"
# An update may only use native code that the store build has, so only
# presentation source may differ from the store release.
base="$(git rev-parse --verify "refs/tags/v$version^{commit}")" || fail "missing store release tag v$version"
git diff --quiet --no-renames "$base" HEAD -- . \
  ':(exclude)App.tsx' ':(exclude)index.js' ':(exclude)src/' ':(exclude)assets/' \
  ':(exclude)__tests__/' ':(exclude)docs/' ||
  fail "cannot confirm a UI-only change since v$version"
[ -n "$(git branch -r --contains "$commit")" ] || fail "push $commit first"
desktop_tag="$(git -C .. describe --tags --exact-match --match 'desktop-v*' HEAD 2>/dev/null)" ||
  fail "the openrung checkout is not at a desktop release tag"
[ "$desktop_tag" = "desktop-v$(cat ../VERSION)" ] || fail "desktop/VERSION does not match $desktop_tag"
dirty="$(git -C .. status --porcelain -- frontend VERSION scripts)"
[ -z "$dirty" ] || fail "uncommitted changes in the desktop checkout"

last="$(gh api --paginate "repos/$repo/releases?per_page=100" \
  --jq '.[].tag_name | select(test("^ui-[1-9][0-9]*$")) | ltrimstr("ui-")' | sort -n | tail -n 1)"
revision=$(( ${last:-0} + 1 ))

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
bash scripts/build-ui.sh "$out"
cp ../VERSION "$out/desktop-version"
/usr/bin/security find-generic-password -s openrung-ui-signing -w |
  node scripts/update-manifest.mjs sign-ui --dir "$out" --revision "$revision"

gh release create "ui-$revision" --repo "$repo" --target "$commit" --prerelease \
  --title "UI $revision" --notes "UI source $commit, for $desktop_tag" "$out"/*.zip "$out/ui.json"
gh workflow run update-manifest.yml --repo "$repo"
echo "published ui-$revision"
