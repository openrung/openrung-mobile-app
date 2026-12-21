# In-app update manifest

The update check exists because of a hard lesson: a breaking change once shipped and old app
versions simply stopped working, with **no way to tell users to update**. The manifest is the
standing channel that fixes that for every version from now on. It is one mechanism serving three
features: the update check, the kill-switch floor (`min_supported`), and freeform operator
broadcasts (`notice`). Checking happens silently on every cold start and app foreground, and on a timer
for a client that stays open (six hours after a successful check, fifteen minutes after a failed
one); what the user *sees* is decided entirely by the manifest contents — so routine daily
releases produce zero prompts.

Client pieces: `src/net/updateManifestClient.ts` (transport routing + verify + decode),
`src/native/OpenRungBroker.ts` (typed native wrapper),
`src/model/updateStatus.ts` (tier derivation), `src/state/updateCheck.ts` (orchestration),
`src/screens/UpdateRequiredScreen.tsx` + `src/components/UpdateBanner.tsx` (UI).
Publishing pieces: `release/update-policy.json` (operator knobs, see `release/README.md`),
`scripts/update-manifest.mjs` (generate/sign/check), and `.github/workflows/update-manifest.yml` —
the **one** publisher, invoked by policy edits on main, by manual dispatch, hourly on a schedule,
and (via `workflow_call`) by `release.yml` after each release. Every invocation runs behind a shared
concurrency mutex and generates from **latest main**, so publishers can never race each other and
a stale checkout can never be the source; `release.yml` itself only fail-fast-validates the
policy/seed and never generates the published manifest.

## The forever contract

Every shipped client keeps checking these URLs with this schema for as long as it is installed —
that is the entire point. Therefore:

- **URLs are immutable.** `AppConfig.UPDATE_MANIFEST_URLS`:
  1. `https://d2r7mdpyevvs1m.cloudfront.net/api/v1/app-manifest` (SNI-less CloudFront front — leads
     because it stays reachable where broker.openrung.org is blocked, mirroring brokerapi's discovery order)
  2. `https://broker.openrung.org/api/v1/app-manifest` (Cloudflare Worker front)
  3. `https://github.com/openrung/openrung-mobile-app/releases/latest/download/update-manifest.json`
     (zero-infrastructure fallback; works from the first release, but github.com is unreliable in
     several target regions)
  The first two exact candidates use the native `OpenRungBroker` brokerapi
  transport. The exact GitHub release URL is the narrow JavaScript `fetch`
  exception because it redirects and the native binding intentionally rejects
  redirects and arbitrary hosts. In the desktop client the host fetches all
  three exact candidates, the GitHub one included, because its webview cannot
  read that cross-origin asset. There is no generic native HTTP method and no
  JavaScript fallback for either broker-hosted candidate.
  These URLs are pinned independently in `AppConfig.UPDATE_MANIFEST_URLS` (what
  the walk consumes) and `MANIFEST_CANDIDATE_URLS` in `updateManifestClient.ts`
  (what the router will accept), because the router accepts nothing else and an
  unrecognized candidate is swallowed by the fail-open walk — editing one copy
  alone would quietly leave only the GitHub candidate. `npm run transport:check`
  asserts both source copies against a single pin, and `updateManifest.test.ts`
  asserts the config list, the exported list, and its own fixtures agree.
  Candidates are walked in order, fail-open, stopping at the first **verified** envelope **at
  least as fresh as the cached one** (steady state: one request). A verified-but-staler copy or
  an unsigned copy keeps the walk going and is used only as a fallback — so one front replaying
  an old signed manifest, or serving a sig-stripped one, cannot shadow the fresher/signed copy on
  a later front; with no cache yet, all fronts are surveyed once and the newest verified wins.
  An all-stale or all-unsigned result against a verified cache counts as a *failed* check
  (15-min retry), never a success. New URLs may be **added** in new app versions; existing ones
  must keep serving (or 404 — a 404 is just a failed candidate) forever.
- **Schema stays 1, changes are additive-only.** Clients ignore unknown fields and null out
  invalid optional ones. Never rename, retype, or repurpose an existing field; add a new one.

## Envelope format

```json
{
  "schema": 1,
  "payload_b64": "<standard base64 of the exact UTF-8 payload bytes>",
  "sig": "ed25519;<key_id>;<base64 signature>"
}
```

The signature covers the exact decoded `payload_b64` bytes (no JSON canonicalization anywhere).
`sig` is optional: an unsigned envelope decodes but is capped client-side at the passive Settings
row. A **present-but-invalid** signature fails that candidate entirely, so a tampered CDN copy
loses to a clean copy from the next candidate. `key_id` = first 8 bytes (hex) of SHA-256 over the
raw 32-byte public key — advisory routing only, all pinned keys are tried.

## Payload format

```json
{
  "schema": 1,
  "generated_at": "2026-07-22T12:00:00.000Z",
  "android": { "latest": "0.4.0", "latest_code": 12, "min_supported": "0.2.0" },
  "ios":     { "latest": "0.4.0", "min_supported": "0.2.0" },
  "desktop": { "latest": "1.0.0", "min_supported": "0.2.0" },
  "promote": "silent",
  "notice": null
}
```

The manifest must never advertise a build that is not actually downloadable, so `latest` is
sourced per platform:

- **android.latest** — always the latest **release tag** (resolved at publish time), never a
  package.json version: a version bump whose release is still building or failed cannot be
  advertised before the APK exists. After a release completes, `release.yml` calls the publisher,
  which resolves the just-created tag. `latest_code` is present only when the tag matches the
  generating checkout's package.json version (otherwise unknowable and null; informational only,
  clients ignore it).
- **ios.latest** — always `ios_latest` from `release/update-policy.json`: iOS App Store releases
  are manual, so the operator records what is actually live and bumps it by policy PR after each
  version goes live. CI rejects `ios_latest` above package.json and any `min_supported` above the
  advertised latest (a floor above what users can install would block them with no fix).

- **desktop.latest** — the highest `desktop-vX.Y.Z` release in the `openrung/openrung`
  repository, where the desktop client (macOS, Windows, Linux) is released under its own version.
  The publisher resolves it on every run, and an hourly scheduled run picks up a new desktop
  release without a change here. One section covers all three systems because a desktop release
  ships all of them or none. With no such release the manifest has no `desktop` section. The
  publish fails on a `min_supported.desktop` above the resolved release. Mobile clients ignore
  the section, and a desktop client reads only this one.

`min_supported`, `promote` and `notice` come from `release/update-policy.json`. `generated_at` is
the newest timestamp among **all** manifest inputs — the generating checkout's HEAD committer
time and the `published_at` of the resolved latest app, desktop client and UI releases —
never plain wall clock. Both inputs are
monotone, so any input change strictly increases the stamp, which gives clients two guarantees:
a late publish from stale inputs carries an honestly-older stamp (rollback monotonicity — a
client never replaces a cached *verified* manifest except with a strictly newer one, so neither
a replayed signed manifest nor a stale publish can lower a raised floor), and an **equal** stamp
implies an **identical** manifest (same policy commit, same release), so clients can stop the
candidate walk on ties and keep their cache without flapping between fronts. Unsigned envelopes
can never displace a verified cache at all.

## Client tier ladder (src/model/updateStatus.ts)

A client reads only its own section: `android`, `ios`, or `desktop` for the desktop client.
`notice.platforms`, when present, lists the sections a notice is for; without it the notice
reaches every client, the desktop one included.

| Condition (per-platform section) | Verified required | UI |
| --- | --- | --- |
| up to date / no manifest | — | nothing |
| behind `latest` | no | passive "Update available" row in Settings |
| behind `latest`, `promote: "notify"` | yes | + one dismissible home banner per version |
| below `min_supported` | yes | full-screen "Update required" (with session-scoped "Continue anyway") |
| `notice` present, undismissed, unexpired | yes | dismissible home card (`level`: info/warn) |

Hard rules, in priority order:

1. **Fail open.** Network/storage/parse failures leave the app exactly as it was. The check never
   gates startup, rendering, or connect. All-candidates-fail = no update UI, retry in 15 min.
2. **Only a verified manifest can prompt or block.** Unsigned tops out at the passive row.
3. **Update destinations are pinned constants** (`AppConfig.UPDATE_URL_ANDROID`,
   `AppConfig.APP_STORE_URL`, `AppConfig.UPDATE_URL_DESKTOP`) — never manifest-supplied, so even a signed manifest cannot
   redirect users to a hostile download. `notice.url` (https-only, verified manifests only) is the
   single server-supplied link, behind an explicit "Learn more".
   An Android build that Google Play installed must update only through Play. Its "Update"
   buttons open the Play listing (pinned natively in `UpdateDestination.kt`) instead of
   `UPDATE_URL_ANDROID`. It is also not shown a notice whose `url` leads to an APK download (an
   `.apk` file, the app's GitHub releases or openrung.org's download page). A build whose
   installer Android could not report is treated the same way until a lookup succeeds. Every
   other Android install keeps the direct download. To reach Play installs too, broadcast a notice
   without an APK link.
4. **"Continue anyway" stays.** A custom-broker user on an "unsupported" build may still work;
   informing beats bricking (availability-first design).

## Serving the fronts

The release asset is the one copy of the manifest. A broker front that answers
`/api/v1/app-manifest` fetches it from the release URL (the third candidate) and serves the same
bytes. Until a front does, clients fall through to the release URL, so the system works without
the fronts. The routes are defined with the fronts, in the `openrung` repository
(`deploy/broker-proxy`).

- `content-type: application/json`, the bytes unchanged, and no header required of the client.
- A front caches the manifest for at most 300 s in all.
- That does not bound how long a new manifest takes to reach a client. A client that checks while
  a front still serves the previous manifest, and already holds that one, counts the check as
  successful and does not check again for `UPDATE_CHECK_INTERVAL_MS` (six hours).

Integrity does not depend on these fronts (the payload is signed; a tampered copy just fails that
candidate, and a client never replaces a verified manifest with an older one), so caching and
proxying are safe.

Native transport changes none of the trust policy: TypeScript retains the exact
raw envelope string, Ed25519 verification, freshness and rollback protection,
cached-manifest re-verification, newest-verified selection, unsigned passive
fallback, sequential ordering, and fail-open background behavior.

## Signing key

- Generate: `node scripts/update-manifest.mjs keygen` → prints `seed_b64` (SECRET), the public
  key + key_id to pin in `AppConfig.MANIFEST_SIGNING_KEYS`, and the vector message/signature pair
  to commit to `testdata/update_manifest_vectors.json` `pinned_keys` (the CI guard verifies the
  pin without the seed — same pattern as the relay signing keys).
- Store `seed_b64` as the GitHub Actions secret `OPENRUNG_MANIFEST_SIGNING_SEED_B64` **and** in
  the team password manager. It exists nowhere else.
- This is deliberately a **separate keypair** from the relay signing keys: the manifest key can
  hard-block app startup, so its power is scoped to exactly that.
- Rotation / loss: keygen a new pair, pin it (keys are a list — ship a release with both pinned),
  swap the secret, and after adoption remove the old pin. Losing the seed only degrades new
  manifests to unsigned (passive row) until a release ships a new pin — nothing bricks.
- The generate step refuses to sign with a seed whose public key is not in the committed
  `pinned_keys`, so a mis-set secret cannot silently produce manifests no client trusts.

## Runbooks

- **Routine release:** do nothing. `promote` stays `silent`; users see only the passive row.
- **After an iOS version goes live on the App Store:** bump `ios_latest` in
  `release/update-policy.json` (PR to main) — until then the manifest keeps advertising the
  previous iOS version, by design.
- **After a desktop client release:** do nothing. The hourly publisher run advertises it; run
  the publish workflow by hand to advertise it sooner.
- **Important release** (security fix, protocol change): set `promote: "notify"` in
  `release/update-policy.json` in the version-bump PR; set it back to `silent` in the next one.
- **Broadcast a notice / raise the floor:** edit `release/update-policy.json`, PR to main —
  `update-manifest.yml` republishes within minutes. Check broker `X-OpenRung-App-Version`
  telemetry before raising `min_supported` (how many users would you block?). CI rejects a floor
  above the current package.json version.
- **Kill a bad manifest fast:** revert the policy PR (or `workflow_dispatch` the publish workflow
  after fixing). Clients re-fetch within 6h, on next foreground, or on next cold start.

## UI updates

The optional top-level `ui` field contains a second schema-1 Ed25519 envelope.
Its signed payload contains `schema: 1`, a positive integer `revision` and an
`{runtime, sha256}` entry for each of `ios`, `android` and `desktop`. Mobile
runtimes are the exact app version plus build number (for example `1.4.0+25`).
Desktop uses its own exact version. The native host supplies its runtime.
A missing UI public key disables loading and staging.

### Enable at release time

1. Run `node scripts/update-manifest.mjs keygen --name ui` on the operator's
   Mac. In Keychain Access, create a password item named
   `openrung-ui-signing` with `seed_b64` as its password. Keep access
   confirmation enabled. Never export the seed into the shell environment
   or put it in a command line, GitHub or CI. Keep the manifest key separate.
2. Add only `public_key_hex` to `releaseKeys` in
   `android/punchbridge/uiupdate/manifest.go`. Rebuild both Libbox artifacts
   and update the desktop mobile-app pin. Ship native builds with those keys
   first.
3. In the same change, say in this repository's `README.md` and in the
   desktop client's that the apps fetch UI archives from GitHub release
   assets while connected.

Both key lists in `manifest.go` may hold several keys. To rotate one, ship
native builds that pin the old and the new key, then sign with the new one.
`manifestKeys` must equal `AppConfig.MANIFEST_SIGNING_KEYS`;
`update-manifest.mjs check` enforces it. The manifest publisher leaves out a
UI release if its metadata is unavailable or no pinned key signed it, and
publishes the rest of the manifest.

### Publish

A UI release carries presentation fixes to existing functionality. Changes
to features, native dependencies, permissions or VPN behavior go through
the regular release process.

1. Branch from the mobile store release tag (`v<version>`), commit the
   presentation change and push the branch.
2. Check out `openrung` at the target desktop release tag
   (`desktop-vX.Y.Z`) and put that branch in `desktop/mobile-app`. Install
   both npm lockfiles (`npm ci`, `npm --prefix ../frontend ci`).
3. From `desktop/mobile-app` on that Mac, run the publisher and approve
   the Keychain read after the builds finish.

   ```sh
   bash scripts/publish-ui.sh
   ```

The publisher requires the store release tag and allows changes only in
`App.tsx`, `index.js`, `src/`, `assets/`, tests and docs. Keep desktop build
inputs clean and remove `OPENRUNG_MOBILE_APP` overrides, including in
local Vite env files. The script builds Hermes bytecode and assets for
each mobile platform and a Vite build for desktop. It pipes the Keychain
password into the signer's stdin to sign the three archive hashes and
native build targets, then publishes the ZIPs and signed `ui.json` in a GitHub
prerelease named `ui-<revision>`, one above the highest existing revision.
It then starts the manifest publisher, which includes the highest numbered
UI release and accounts for its publication time in `generated_at`.
The manifest publisher checks the release signature using only the UI
public key.

A release names one build per platform, the one in the checkout it was
built from, and the manifest carries only the newest release. A platform
whose installed build is a different one ignores the release, because its
runtime does not match, and a later release replaces the offer of an
earlier one.

### On the device

The update check passes verified cached and fresh envelopes to Go.
Go waits for a native tunnel connection and verifies both signatures
and the runtime before fetching the matching ZIP. A newer offer waits
for the active download to finish. Disconnecting cancels the download
and reconnecting retries the latest offer. The mobile apps use the
device tunnel while it is up. In proxy mode the desktop client sends the
download through its loopback proxy. Go checks the
archive hash and stages it for the next UI launch, in app-private storage
that is kept out of backups. What an earlier native build staged is removed
at the first launch of the next one.

Startup uses local data only. A pending trial is consumed before loading
and becomes stable when React mounts. An interrupted launch falls back to the previous stable UI
or the embedded copy. A failure after mount needs a new revision. Publish
the corrected or reverted source as a new revision to roll back.
Deleting a release does not revoke a cached bundle.

To test locally, run `go test -race ./...` in `android/punchbridge/uiupdate`.
From the desktop submodule with both npm lockfiles installed, run
`bash scripts/build-ui.sh /tmp/openrung-ui` to build unsigned archives.
