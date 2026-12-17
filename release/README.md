# release/update-policy.json — the in-app update broadcast channel

This file is the operator-controlled half of the in-app update check (the version numbers are
filled in automatically from package.json at publish time). Editing it and merging to main is how
you broadcast to every installed app — `.github/workflows/update-manifest.yml` republishes the
signed manifest on every change to this file, no app release needed. Full schema, threat model and
serving contract: [docs/UPDATE_MANIFEST.md](../docs/UPDATE_MANIFEST.md).

## Fields

- `min_supported.{android,ios,desktop}` — the kill-switch floor (`"x.y.z"`). Clients BELOW this version
  show the full-screen "Update required" screen (with a "Continue anyway" escape hatch for
  self-hosted-broker users). Raise it only for versions that genuinely cannot work anymore
  (protocol breaks), and only after checking the broker's `X-OpenRung-App-Version` telemetry for
  how many users you'd be blocking. CI rejects a floor above the current package.json version.
  Blocking requires a SIGNED manifest — see the signing-key section of docs/UPDATE_MANIFEST.md.
- `ios_latest` — the iOS version **actually live on the App Store** (`"x.y.z"`). iOS releases are
  manual, so CI cannot know this: bump it by PR once a version is released on the App Store. The manifest
  advertises exactly this to iOS users — never the source version, which may not be built for
  iOS yet. CI rejects a value above package.json and a `min_supported.ios` above it. (Android
  needs no equivalent: the release path publishes the manifest atomically with the APK, and the
  broadcast workflow reads the latest release tag.)
- The desktop client's latest version is not in this file: the publisher reads the latest
  `desktop-vX.Y.Z` release from the `openrung/openrung` repository, hourly and on every publish.
  `min_supported.desktop` is its floor; the publish fails on a floor above that release.
- `promote` — `"silent"` (default: no UI beyond the passive Settings row) or `"notify"` (one
  dismissible home-screen banner per version). Set `notify` when cutting a release users should
  actually install (security fixes, protocol changes); set it back to `silent` afterwards.
- `notice` — `null`, or a freeform broadcast shown as a dismissible card on the home screen:

```json
{
  "id": "2026-07-relay-migration",
  "level": "warn",
  "title": { "en": "Relay network changing", "fa": "…" },
  "body": { "en": "Update before Aug 1 or the app will stop connecting.", "fa": "…" },
  "url": null,
  "expires": "2026-08-01T00:00:00Z"
}
```

  Dismissal is keyed by `id` — to re-show a notice, change the `id`. `title`/`body` are
  `{locale: text}` maps; `en` is required, other app locales (`zh-CN`, `zh-TW`, `fa`, `ru`, `ar`,
  `tr`, `vi`, `my`) fall back to English when missing. `url` (https only) adds a "Learn more"
  button. `expires` (ISO-8601, optional) auto-hides the notice client-side.
  `platforms` (optional) limits the notice to some of `"android"`, `"ios"` and `"desktop"`;
  leave it out to reach every client. A notice about a mobile release should name the mobile
  platforms, or the desktop client shows it too.

Validate locally before pushing:

```bash
node scripts/update-manifest.mjs check
```

## Over-the-air bundle descriptors

`release/ota/<platform>-<build>.json` holds the signed descriptor of the
over-the-air UI bundle for one build, written by `node scripts/ota.mjs sign`,
and the tag of the source it was built from. Merging a change to this folder
publishes: `update-manifest.yml` copies each archive from its GitHub release
to the download bucket and puts the descriptors in the manifest. A pull
request that changes the folder is checked by `ota-check.yml`. The steps are
in [docs/OTA_BUNDLES.md](../docs/OTA_BUNDLES.md#publishing).

