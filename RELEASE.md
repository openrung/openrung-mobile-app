# Release checklist — license & corresponding-source obligations

The OpenRung mobile app statically links **sing-box / libbox**, which is
**GPL-3.0-or-later**. That makes the whole app GPL-3.0-or-later and imposes a
GPL §6 obligation: anyone you distribute a build to (TestFlight, Play, direct
APK) must be able to obtain the *complete corresponding source* for that exact
binary. This file is the per-release procedure that keeps that obligation
satisfiable. Do all of it before tagging a release.

## 1. Pin the sing-box revision

The sing-box engine revision is pinned in [`SINGBOX_VERSION`](SINGBOX_VERSION) as a Go
pseudo-version (`v0.0.0-<utc>-<12-char-commit>`; the trailing 12 characters are
the upstream commit SHA). Both build paths consume it:

- Android — [`android/build-libbox-release.sh`](android/build-libbox-release.sh)
  reads it directly.
- iOS — [`ios/ThirdParty/README.md`](ios/ThirdParty/README.md) checks out that
  commit before building `Libbox.xcframework`.

When you move to a newer sing-box, update `SINGBOX_VERSION` **only**, rebuild
both artifacts from it, and commit the new pin in the same change.

Both build scripts apply OpenRung's sing-box source patches,
[`scripts/singbox-patches/*.patch`](scripts/singbox-patches), to the pinned
tree through [`scripts/patch-singbox-source.sh`](scripts/patch-singbox-source.sh),
then run the regression tests the patches add
(`go test -tags with_utls ./common/tls -run TestOpenRung` and
`go test -tags with_clash_api ./common/trafficcontrol -run TestOpenRung`). Every hunk must
apply exactly, so a `SINGBOX_VERSION` bump that moves the patched code fails the
build until the patch is rebased. The patches are part of the corresponding
source: keep them with the tagged commit, and list each one in
`THIRD_PARTY_NOTICES.md`.

Both platforms compile the first-party punch client into their existing
gomobile Libbox artifact. The gomobile binding and its QUIC session layer are
committed under [`android/punchbridge`](android/punchbridge) and pinned by the
repository commit/tag being released, while the shared punch protocol core is
consumed as the Go module `github.com/openrung/openrung/punchcore` at the
version pinned in [`android/punchbridge/go.mod`](android/punchbridge/go.mod),
with `go.sum` recording its hash once the tagged version has been fetched.
Bumping the core is a `go.mod`/`go.sum` edit committed like a
`SINGBOX_VERSION` bump: rebuild both Libbox artifacts in the same change.

Both native Libbox artifacts consume the WSS/CDN transport implementation only
as the tagged Go module `github.com/openrung/openrung/wsscore`, currently pinned
to **v0.9.0**
in `android/punchbridge/go.mod` with its checksum in `go.sum`. Do not copy its
WebSocket/TLS/yamux transport into this repository. A wsscore bump, like a
punchcore bump, MUST update the exact module pin and checksum and rebuild both
the combined Android AAR and unified Apple XCFramework in the same change.

Both artifacts also consume the broker control-plane implementation as the
tagged Go module `github.com/openrung/openrung/brokerapi`, currently pinned to
**v0.14.1** in the same `go.mod` with its checksum in `go.sum`. Its thin
gomobile binding is
compiled into the existing libbox runtime; never create a second AAR or
XCFramework for it. Production constructors pass a nil HTTP client so eligible
direct broker requests attempt opportunistic ECH with verified ordinary-TLS
fallback. The binding serves both platform-native VPN clients and the dedicated
React Native `OpenRungBroker` module through constructor-specific factories;
never add a second Go runtime or a legacy JavaScript fallback.

### Bumping the punchcore pin

A punch wire/protocol change flows like this:

1. The change lands in the `openrung/openrung` repository (its hub, relays,
   and desktop client consume `punchcore/` via an in-repo `replace`, so the
   servers and desktop stay atomically consistent).
2. That PR bumps `punchcore/VERSION`; on merge, the openrung repo's
   `punchcore-tag.yml` workflow tags `punchcore/v$(VERSION)` on the merge
   commit automatically (a PR check there enforces the bump). If a tag is
   ever pushed by hand instead, push it **before** anything fetches the
   version: if `proxy.golang.org` was asked early, it negative-caches the
   miss — wait a few minutes for the cache TTL to expire and re-fetch.
3. Dependabot ([`.github/dependabot.yml`](.github/dependabot.yml), scoped to
   the four shared OpenRung modules only) opens the bump PR here — the require in
   `android/punchbridge/go.mod` plus `go.sum`. Manual fallback:
   `go get github.com/openrung/openrung/punchcore@vX.Y.Z` inside
   `android/punchbridge`. Either way the bump automatically busts the AAR CI
   caches (both cache keys hash `go.mod`/`go.sum`), and the bump PR itself
   rebuilds the AAR and runs the Android unit tests via
   `.github/workflows/android-unit-test.yml`.
4. Rebuild both artifacts via `android/build-libbox-release.sh` and
   `ios/build-libbox-release.sh`, then ship.

For local cross-repo development against an untagged punchcore checkout, use an
uncommitted `go.work` (see `.gitignore`) and/or
`PUNCHCORE_SRC=/path/to/openrung/punchcore` with either artifact build script.
Both modes are **dev-only**: never commit a `replace`, and never release an artifact built
with `PUNCHCORE_SRC`, `WSSCORE_SRC`, or `BROKERAPI_SRC` set.

### Bumping the wsscore pin

Use only a released `wsscore/vX.Y.Z` tag from `openrung/openrung`; do not pin a
branch or pseudo-version. Dependabot is scoped to open bump PRs for all shared
OpenRung modules. Manual fallback, from `android/punchbridge`:

```sh
GOWORK=off go get github.com/openrung/openrung/wsscore@vX.Y.Z
```

For cross-repository development, set
`WSSCORE_SRC=/path/to/openrung/wsscore` when running
`android/build-libbox-release.sh` to supply an explicit local replace. It is
development-only: never commit that replace and never distribute an AAR built
with `WSSCORE_SRC` set.

### Bumping the brokerapi pin

Use only a released `brokerapi/vX.Y.Z` tag from `openrung/openrung`; never add a
committed local `replace`. Manual fallback, from `android/punchbridge`:

```sh
GOWORK=off go get github.com/openrung/openrung/brokerapi@vX.Y.Z
```

Rebuild and validate both Libbox artifacts in the same change. For coordinated
cross-repository development only, both build scripts accept
`BROKERAPI_SRC=/absolute/path/to/openrung/brokerapi`; artifacts built with that
override are not releasable.

### Bumping the connectcore pin

Both artifacts also consume the shared client-policy layer (the connection
engine and its failure classifier) as the tagged Go module
`github.com/openrung/openrung/connectcore`. Use only a released
`connectcore/vX.Y.Z` tag from `openrung/openrung`; never add a committed local
`replace`. Manual fallback, from `android/punchbridge`:

```sh
GOWORK=off go get github.com/openrung/openrung/connectcore@vX.Y.Z
```

Rebuild and validate both Libbox artifacts in the same change. connectcore
requires specific brokerapi and wsscore versions of its own, so a connectcore
bump can raise those pins with it — review the full `go.mod` diff, not just the
one line. For coordinated cross-repository development only, both build scripts
accept `CONNECTCORE_SRC=/absolute/path/to/openrung/connectcore`; artifacts
built with that override are not releasable.

## 2. Rebuild both engine artifacts from their corresponding source

Both are git-ignored (large, generated). Rebuild from the pinned revision:

```sh
# One-time Android build tools (the fork/version pinned by sing-box).
# The build script also needs python3 on PATH (parses all shared-module pins).
go install github.com/sagernet/gomobile/cmd/gomobile@v0.1.12
go install github.com/sagernet/gomobile/cmd/gobind@v0.1.12

# Android → android/app/libs/libbox.aar
#   (all four Android ABIs; bindings + pinned brokerapi/connectcore/punchcore/wsscore)
./android/build-libbox-release.sh

# iOS → ios/ThirdParty/Libbox.xcframework
#   (device+simulator framework: bindings + pinned brokerapi/connectcore/punchcore/wsscore)
./ios/build-libbox-release.sh
```

Both artifact inputs are the sing-box pin, the tagged
`android/punchbridge` binding/session source, and the brokerapi, connectcore,
punchcore, and wsscore module versions in `android/punchbridge/go.mod`. A stale cached AAR or
XCFramework is a release blocker; release
CI must hash all inputs and the corresponding build script. For the shared
modules, CI hashes the *pins*
(`go.mod`/`go.sum`), not their
source trees — those live in the `openrung/openrung` repository at the recorded
versions, so the tagged versions, not the cache key, make the build reproducible.

Both build scripts trim sing-box's libbox build tags to the feature set OpenRung
actually uses before invoking sing-box's `build_libbox`: they drop
`with_tailscale` (and its `ts_omit_*` companions), `with_wireguard`, and
`with_naive_outbound`, none of which OpenRung ever emits (it uses only
vless/direct/block outbounds). `with_utls` (Reality), `with_clash_api` (byte
accounting), `with_gvisor`, and `with_quic` are kept. The trim is an
assert-then-replace patch of the tag literals in
`cmd/internal/build_libbox/main.go`, so a `SINGBOX_VERSION` bump that reshuffles
those literals fails the build and forces the tag set to be re-reviewed. The tag
set now materially defines the shipped binary, so it is part of the GPL
corresponding-source recipe and must stay recorded here.

The tag trim alone does not unlink `tailscale.com`: libbox's
`native_shell_session.go` is gated only by OS and imports
`protocol/tailscale/tailssh`, whose files build under `with_gvisor` (not
`with_tailscale`), so the kept `with_gvisor` tag re-links the entire Tailscale
module (~12 MB per binary). Both build scripts therefore also swap the build
tags on `experimental/libbox/native_shell_session{,_stub}.go` so the stub
(which reports "not supported") always compiles and the `tailssh` importer
never does. OpenRung has no `NativeShellSession` callers. Same
assert-then-replace tripwire; this swap is likewise part of the recorded
corresponding-source recipe.

The Android build targets all four ABIs at the **AAR** layer but ships an
**arm64-only release APK** — two artifacts, two distinct checks:

- **`libbox.aar` must still contain all four ABIs** (`armeabi-v7a`, `arm64-v8a`,
  `x86`, `x86_64`), matching `reactNativeArchitectures` in
  `android/gradle.properties`. Debug/emulator builds link this AAR, so an x86_64
  emulator needs its slice; inspect the AAR before release and reject a
  partial-ABI AAR (`unzip -l android/app/libs/libbox.aar | grep '\.so'` must list
  all four ABIs).
- **The signed release APK is intentionally arm64-only.** Broker telemetry showed
  ~0 genuinely 32-bit devices (every device is API ≥ 26 / Android 8.0+, all arm64),
  so armeabi-v7a is dropped along with the emulator-only x86/x86_64; this APK is a
  direct download, not a Play split delivery. It takes **two coordinated levers**,
  because non-arm64 `.so` reach the APK by two paths and `ndk.abiFilters` reliably
  controls neither:
  1. `android/app/build.gradle` applies a **release-scoped** `packaging.jniLibs`
     exclude (via `androidComponents`) that drops the armeabi-v7a/x86/x86_64 slices
     of the **AAR-prebuilt** libs (the libbox AAR, the MapLibre SDK).
  2. `.github/workflows/release.yml` builds with
     **`-PreactNativeArchitectures=arm64-v8a`**, so React Native's own prefab/Hermes
     cores (`libreactnative.so`, `libhermesvm.so`, `libjsi.so`, `libfbjni.so`,
     `libc++_shared.so`) never get non-arm64 slices. A manual `assembleRelease`
     **must pass this flag** or the RN cores ship other ABIs.

  Both are scoped to release, so debug keeps all four ABIs (any emulator still
  runs). It stays one monolithic universal APK, so offline sharing still accepts it
  (§4). **Verify** with `unzip -l app-release.apk | grep 'lib/'`: expect
  `lib/arm64-v8a/` entries only, and **no** `lib/armeabi-v7a/`, `lib/x86/`, or
  `lib/x86_64/`. (Measured: the tag trim + arm64-only took the release APK from
  ~360 MB to ~89 MB.)

  Should a genuinely 32-bit-only device ever appear (none in 8 days of telemetry;
  the app's telemetry has no ABI field, so this was inferred from OS level + model),
  restore `armeabi-v7a` to both levers.

There is currently **no CI gate that builds or inspects the Apple
XCFramework**. CI runs the Go binding tests and syntax-checks
`ios/build-libbox-release.sh`, but the device/simulator framework build still
requires macOS tooling and is a manual release gate. Until CI builds the
XCFramework, the release owner must run the script and verify both required
slices and exported punch, WSS, and broker symbols as described below.

For Android and iOS releases, also verify every live bare-IP punch coordinator's leaf
SHA-256 against each platform's `AppConfig` punch-coordinator pin map. Coordinate
certificate rotation by shipping the replacement pin before the broker starts
advertising the replacement endpoint/certificate.

## 3. NAT-punch and WSS/CDN platform rollout gate

The NAT-punch and WSS/CDN clients ship on Android and iOS, but every advertised relay must
retain its normal Reality endpoint for older client versions. Do not advertise
a punch- or WSS-only relay: RelayHub Reality remains the
compatibility and rollback path.

Roll out in this order:

1. Deploy and verify every punch coordinator, CDN front, and broker ticket endpoint on all
   broker fronts. Tickets must be short-lived, single-use, and bound to the
   exact relay/front pair; redirects remain disabled.
2. Build `android/app/libs/libbox.aar` and
   `ios/ThirdParty/Libbox.xcframework` from their pinned inputs with the two
   release scripts. Confirm the AAR contains the mobile engine constructor,
   the WSS socket protector, and the broker operation constructors/results.
   Confirm both Apple device arm64 and simulator arm64/x86_64 slices export
   matching `LibboxNewOpenRungMobileEngineForIOS`,
   `LibboxNewOpenRungBrokerOperationForIOS`,
   `LibboxNewOpenRungBrokerOperationForReactNative`, speed/manifest operation
   methods, and their result getters. A local
   `BROKERAPI_SRC`, `WSSCORE_SRC`, or `PUNCHCORE_SRC` artifact is a release
   blocker.
3. Run `go test -race ./...` and `go vet ./...` in `android/punchbridge`, the
   complete Android JVM and iOS unit suites, and Android/iOS platform builds.
   Smoke-test real devices on both platforms: successful punch, punch decline
   or incompatible NAT falling back to RelayHub, rapid-loss circuit opening,
   direct success (no WSS ticket),
   eligible remote failure (ticket then WSS), disconnect during dial, and
   Wi-Fi/cellular changes. For a signed native one-label `*.cloudfront.net`
   front, capture the ClientHello at a controlled edge and verify that SNI is
   absent while the encrypted HTTP Host remains the exact signed hostname and
   invalid certificates still fail. Also verify that custom CloudFront CNAMEs
   and other CDNs retain ordinary URL-derived SNI. Never retry the same
   single-use ticket with SNI after an ambiguous no-SNI handshake failure.
   Android additionally verifies punch and WSS socket-protection refusal never
   connects; iOS verifies the PacketTunnel-only Apple engine constructor uses the
   nil-protector punchcore/wsscore paths, and that startup/health classification
   uses the bounded `createTCPConnectionThroughTunnel` probe rather than a
   provider-originated `URLSession`. A simulator build is necessary but is not
   a substitute for either real-device VPN test.
4. Add canonical, ID-sorted fronts to a small set of eligible foundation,
   direct, port-443 relay descriptors and sign the complete list. Never repair
   malformed signed input client-side. Expand only after ticket issuance,
   handshake, end-to-end probe, and network-recovery rates are healthy.
5. Watch `punch_attempted`, `punch_failed`, `punch_succeeded`,
   `punch_path_lost`, `punch_fallback`, `transport_fallback`,
   `transport_failed` (`transport=wss`, front ID,
   stage), `transport_path_lost`, and `connection_succeeded.transport`. Only the
   direct failure may affect relay health; ticket/CDN/front failures are
   transport-only signals. A rise in WSS failures must not quarantine the relay.
   Also verify a changed physical-network fingerprint on iOS, and a
   physical-network epoch change on Android, stop the Reality engine before the
   WSS adapter and recover through fresh signed discovery, direct-first, and
   fresh-ticket policy. Repeated identical `NWPath` callbacks and extension wake
   alone must leave a healthy iOS WSS session in place and must not mint a ticket;
   wake resumes the engine. A native WSS close or the configured end-to-end
   health-failure threshold must still start recovery. On both platforms, verify
   unexpected libbox exit is terminal on direct, punched, and WSS sessions: it
   must not reladder or request a ticket. Native-adapter recovery must cancel
   the engine monitor, stop libbox, close the epoch monitor, and then close the
   punch or WSS adapter before waiting for a usable physical network.

Rollback is descriptor-first: remove `wss_fronts` from newly signed relay lists
to return new sessions to direct-only behavior, while keeping the ticket API and
fronts alive long enough for already-issued short-lived tickets and active
sessions to drain. Do not reuse a ticket during rollback or after a physical
network change.

### React Native broker transport release gate

`OpenRungBroker` exposes only directory discovery, telemetry, manifest-candidate
fetch, and request cancellation. Confirm WSS
tickets or front URLs never cross that bridge: RN discovery must remove the
VPN-only `wss_fronts` field before resolving JavaScript. Every request must
create one single-use operation, and cancelling the Kotlin coroutine or Swift
task must reach the shared `Close` runner. A stale native artifact must reject
`unavailable`; there is no runtime fallback to the removed JavaScript broker
transports.

Run the static broker-transport guard, Jest, TypeScript, Android unit/build
checks, Go test/vet/race checks, iOS hostless tests/builds, and both artifact
symbol/slice checks. The ordinary HTTP exceptions are deliberately narrow:
the exact redirecting GitHub manifest URL, non-broker GeoIP checks, the
through-tunnel probes (dedicated `probe.openrung.org` plus the Cloudflare
fallback), Android's physical-Network-bound gstatic/Cloudflare
connectivity probe, and iOS donations to the website. The broker and CloudFront manifest candidates use
brokerapi.

Before release, perform these checks on physical devices and do not infer them
from simulator/unit results:

- directory refresh while disconnected;
- normal VPN connect and WSS fallback/recovery;
- telemetry delivery;
- request cancellation;
- direct, CloudFront, and GitHub manifest paths;
- Wi-Fi/cellular transitions and captive-portal behavior;
- system proxy behavior;
- deliberate ECH-blocked verified ordinary-TLS fallback;
- packet capture showing ECH on a supported direct attempt; and
- confirmation that no WSS ticket or URL appears in JavaScript, logs, errors,
  or telemetry.

Rollback of the React Native broker transport itself is by shipping or
reverting the app version, never a hidden legacy-transport switch.

## 4. Verify the license surfaces are current

- **Bundled notices** — [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and
  its in-app mirror [`src/licenses/notices.ts`](src/licenses/notices.ts) must
  list every distributed dependency. If you added or removed a runtime native
  dependency this cycle, update **both** (they are kept in sync by hand) and
  bump versions.
- **In-app screen** — confirm the About tab → "Open-source licenses" screen
  and its full-text sub-screen render the notices and the full GPL-3.0 text.
- **Source link** — `AppConfig.SOURCE_URL` in
  [`src/config.ts`](src/config.ts) must point at this repository, and the
  repository must be reachable by whoever receives the build (GPL §6). If the
  repo is private, publish it or a mirror before external distribution.

### Android offline-sharing check

Install the signed `assembleRelease` artifact on an Android device and confirm
that About us → "Share OpenRung offline" opens the system sharesheet
with an `OpenRung-<version>.apk` attachment.
`adb shell pm path com.openrung.mobile` must report exactly one APK path for the
release used in this test. The app intentionally refuses installs with
`splitSourceDirs`, because their `sourceDir` is only `base.apk` and cannot be
installed independently on the receiving phone. Complete one offline
phone-to-phone transfer and verify the received APK's SHA-256 and signing
certificate against the original release artifact before publishing.

## 5. Verify Apple privacy disclosures

Before every TestFlight or App Store submission, confirm the public policy at
`https://www.openrung.org/privacy` still matches the shipping iOS telemetry.
Then update and publish the App Privacy answers in App Store Connect. The
answers must match [`ios/OpenRung/PrivacyInfo.xcprivacy`](ios/OpenRung/PrivacyInfo.xcprivacy):

| App Store Connect data type | Current iOS data | Linked to user | Purposes |
| --- | --- | --- | --- |
| Coarse Location | IP-derived country and city | Yes | App Functionality; Analytics |
| Device ID | Persistent installation ID plus connection/session/event IDs linked to it | Yes | App Functionality; Analytics |
| Product Interaction | Connection attempts and outcomes, relay choice | Yes | App Functionality; Analytics |
| Other Usage Data | Session/connection duration, heartbeats, and cumulative traffic totals | Yes | App Functionality; Analytics |
| Performance Data | Broker, relay, tunnel, and probe timings | Yes | App Functionality; Analytics |
| Other Diagnostic Data | Failure details plus app, OS, device, and network diagnostics | Yes | App Functionality; Analytics |
| Other Data Types | Public/source IP, provider/organization/ASN, locale, time zone, and network state | Yes | App Functionality; Analytics |
| Email Address | Donor's address for the receipt, only with an Apple Pay donation | Yes | App Functionality |
| Payment Info | Amount, card network, card name (usually with its last four digits) and Apple's encrypted payment token, only with an Apple Pay donation | Yes | App Functionality |

All current types are **not used for tracking**. Also set the App Store Connect
Privacy Policy URL to `https://www.openrung.org/privacy`. If the telemetry
schema changes, update the manifest, this table, the public policy, and App
Store Connect together before distributing the new build.

## 6. Store distribution

App Store, TestFlight and Google Play builds follow the same
corresponding-source steps as every other channel (§1–4). Do not use the
sing-box name in store listings or imply association with SagerNet.

**Donations with Apple Pay (iOS).** App Review accepts them only from a nonprofit that Apple
has approved (guideline 3.2.1(vi)), so the Foundation's approval comes before the first build
that contains them. The app ID needs the Apple Pay capability with the merchant ID
`merchant.com.openrung.app`, and that merchant ID needs a payment processing certificate made
from Stripe's signing request. The certificate expires after 25 months; renew it before then,
or donations stop working in every installed app.

**Google Play.** The release workflow builds the Play bundle (`bundleRelease`)
next to the APK, from the same commit, flag and upload key. It checks the
bundle's signer and that it carries `arm64-v8a` native libraries only, then
attaches it to the workflow run as the `…-release-aab` artifact (kept 90 days;
it is not a public release asset). Download it from the run and upload it to
Play Console by hand. `android/app/build.gradle` turns off the bundle's
language, density and ABI splits, so Play installs one monolithic `base.apk`
and offline sharing (§4) keeps working for Play installs. After a Play install,
`adb shell pm path com.openrung.mobile` must still report exactly one path.

## 7. Retention

OpenRung provides the corresponding source for at least **three (3) years**
after distribution. Keep the tagged commit (including `android/punchbridge`) +
the matching `SINGBOX_VERSION` + the pinned
`github.com/openrung/openrung/brokerapi` version (the
`brokerapi/vX.Y.Z` tag) +
the pinned
`github.com/openrung/openrung/connectcore` version (the `connectcore/vX.Y.Z`
tag) +
the pinned
`github.com/openrung/openrung/punchcore` version (the `punchcore/vX.Y.Z` tag in
the `openrung/openrung` repository recorded in `android/punchbridge/go.mod`) +
the pinned `github.com/openrung/openrung/wsscore` version (`wsscore/vX.Y.Z`)
reachable for that long. This extends the 3-year retention promise to both
artifacts and all shared modules in the `openrung/openrung` repository's tagged
history.

## 8. Bumping the app version

The version **string** lives in exactly one place — `version` in
[`package.json`](package.json). Everything else derives from it, so never edit
the version in the other files by hand:

- **Android** `versionName` — read from `package.json` by
  [`android/app/build.gradle`](android/app/build.gradle) at build time.
- **iOS** `MARKETING_VERSION` — injected as `${APP_VERSION}` when
  [`ios/scripts/generate-project.sh`](ios/scripts/generate-project.sh)
  regenerates the Xcode project.
- **In-app** `APP_VERSION` — imported from `package.json` in
  [`src/config.ts`](src/config.ts).

To cut a new version:

```sh
npm version <new-version> --no-git-tag-version   # or edit package.json's "version"
./ios/scripts/generate-project.sh                # re-bake iOS MARKETING_VERSION
npm run version:check                            # verify everything is in sync
```

`npm run version:check` ([`scripts/check-versions.mjs`](scripts/check-versions.mjs))
is also run in CI ([`.github/workflows/version-check.yml`](.github/workflows/version-check.yml))
and fails the build if any source drifts from `package.json` — in practice the
only thing that can drift is a stale committed `project.pbxproj` (fix by
re-running `generate-project.sh`).

The Android `versionCode` and iOS `CURRENT_PROJECT_VERSION` are **build
numbers**, a separate monotonic integer from the version string; bump those by
hand per store upload.

## 9. Update manifest (in-app update check)

Every release automatically publishes a signed `update-manifest.json` (a release
asset) that shipped apps poll to learn about new versions, the
supported-version floor, and operator broadcasts. Per release, decide ONE
thing: does this release warrant a prompt? If yes, set `promote: "notify"` in
[`release/update-policy.json`](release/update-policy.json) in the version-bump
PR (and revert to `"silent"` in the next one); if it's a routine release,
touch nothing. After an iOS version goes live on the App Store, bump
`ios_latest` in the same policy file — the manifest advertises exactly that
to iOS users, so it stays honest while the (manual) iOS pipeline lags Android. The desktop
client's version needs no such record: the publisher reads its latest release from the
`openrung/openrung` repository. Raising `min_supported` (the kill switch) and broadcasting
notices are policy edits with their own workflow and do not require a release
at all — see [`release/README.md`](release/README.md) and
[`docs/UPDATE_MANIFEST.md`](docs/UPDATE_MANIFEST.md) (signing-key handling
lives there too: secret `OPENRUNG_MANIFEST_SIGNING_SEED_B64`).
