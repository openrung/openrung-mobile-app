#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds, signs and publishes one UI release from the operator's machine
# (docs/UPDATE_MANIFEST.md#ui-updates). The signing seed never goes to CI.
#
# Run from desktop/mobile-app in an openrung checkout at the target desktop
# release tag, with this checkout at the mobile store release plus the
# presentation change, pushed to GitHub.
set -euo pipefail
: "${OPENRUNG_UI_SIGNING_SEED_B64:?set it to the UI signing seed}"
repo=openrung/openrung-mobile-app
fail() { echo "error: $*" >&2; exit 1; }

version="$(node -p "require('./package.json').version")"
commit="$(git rev-parse HEAD)"
[ -z "$(git status --porcelain)" ] || fail "uncommitted changes"
# An update may only use native code that the store build has.
git diff --quiet "v$version" HEAD -- android ios package.json package-lock.json SINGBOX_VERSION ||
  fail "native code or dependencies differ from v$version: cut a store release instead"
[ -n "$(git branch -r --contains "$commit")" ] || fail "push $commit first"
desktop_tag="$(git -C .. describe --tags --exact-match --match 'desktop-v*' HEAD 2>/dev/null)" ||
  fail "the openrung checkout is not at a desktop release tag"
[ "$desktop_tag" = "desktop-v$(cat ../VERSION)" ] || fail "desktop/VERSION does not match $desktop_tag"

last="$(gh api --paginate "repos/$repo/releases?per_page=100" \
  --jq '.[].tag_name | select(test("^ui-[1-9][0-9]*$")) | ltrimstr("ui-")' | sort -n | tail -n 1)"
revision=$(( ${last:-0} + 1 ))

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
bash scripts/build-ui.sh "$out"
cp ../VERSION "$out/desktop-version"
node scripts/update-manifest.mjs sign-ui --dir "$out" --revision "$revision"

gh release create "ui-$revision" --repo "$repo" --target "$commit" --prerelease \
  --title "UI $revision" --notes "UI source $commit, for $desktop_tag" "$out"/*.zip "$out/ui.json"
gh workflow run update-manifest.yml --repo "$repo"
echo "published ui-$revision"
