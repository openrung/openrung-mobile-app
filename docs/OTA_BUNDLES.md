# Over-the-air UI bundles

An over-the-air (OTA) bundle replaces the app's JavaScript bundle without a
store release. It can change TypeScript and bundled images. It cannot change
native code, the engine, permissions or the bridge.

> **Status: built, switched off.** The Go binding, both hosts, the build and
> signing tool and the publisher are in place and tested. No signing key is
> pinned, so no descriptor can be committed and nothing is published. With no
> pinned key every offer fails verification, so no install ever downloads or
> loads a bundle. The fronts do not serve archives yet.

## What a bundle is

One `tar` + `gzip` archive for one platform and one native build:

- `bundle.hbc` at the root: the Hermes bytecode.
- Beside it, the asset folders that `react-native bundle` writes when
  `--assets-dest` is the bundle's own folder (`drawable-*/` on Android,
  `assets/` on iOS). React Native resolves images next to a bundle that was
  loaded from a file.

A bundle is bound to the exact build it was compiled for, because the
bytecode and the bridge must match the binary.

## Descriptor

A descriptor authorizes one archive. It travels in the update manifest's
envelope format ([UPDATE_MANIFEST.md](UPDATE_MANIFEST.md)): `payload_b64` and
`sig`, with the Ed25519 signature over the exact payload bytes. Unlike the
manifest, the signature is mandatory.

```json
{
  "schema": 1,
  "kind": "ota-bundle",
  "platform": "ios",
  "for_build": "1.1.0+23",
  "seq": 3,
  "sha256": "<lowercase hex of the archive bytes>",
  "size": 755868,
  "canary": false
}
```

| Field | Rule |
| --- | --- |
| `schema` | `1`. A descriptor with another schema is ignored. |
| `kind` | Must be `ota-bundle`, so a payload signed for another purpose is never read as a descriptor. |
| `platform` | `android` or `ios`. Other platforms are ignored. |
| `for_build` | `<version>+<build number>`. Compared exactly. |
| `seq` | Integer from 1. Only goes up, per platform and build. |
| `sha256` | The archive's hash, or `null` for a tombstone. |
| `size` | The archive's length in bytes, at most 8 MiB. Absent on a tombstone. |
| `canary` | Optional. `true` limits the bundle to installs with the preview switch on. |

A **tombstone** withdraws OTA bundles for that build: the app goes back to
the bundle inside it.

Unknown fields are ignored. The manifest's platform section carries the
envelopes unchanged in an `ota` list, at most eight.

## Signing key

OTA descriptors have their own Ed25519 key. It is not the manifest key, and
it is held offline, never in CI. Public keys are pinned in
`openRungOtaSigningKeys` in `android/punchbridge/ota_binding.go`, one list
for both platforms.

`testdata/ota_descriptor_vectors.json` holds a test key (seed: 32 bytes of
`0x77`) and two signed envelopes. Ed25519 is deterministic, so any signer
given that seed and `payload_json` must produce exactly `sig`. A test fails
if the test key is ever pinned.

## Binding

`android/punchbridge/ota_binding.go`, grafted into libbox as
`openrung_ota.go`.

```
NewOpenRungOtaOperationForAndroid(appVersion, apiLevel)
NewOpenRungOtaOperationForIOS(appVersion, osVersion)
  .Apply(offersJSON, build, highestSeenSeq, canaryEnabled, storeDir) -> OpenRungOtaResult
  .Close()
```

An operation is single-use and cancelable, like a broker operation. `Apply`
takes the manifest's `ota` list verbatim and does this:

1. Verifies each envelope against the pinned keys and validates its
   descriptor.
2. Keeps the descriptors for this platform and `build` whose `seq` is above
   `highestSeenSeq`, minus canaries when `canaryEnabled` is false. Takes the
   one with the highest `seq`.
3. For a tombstone, returns without touching the network or the disk.
4. Otherwise downloads `<front>/api/v1/app-bundle/<sha256>` from the pinned
   broker fronts in order. The host and the path never come from the offer.
   A body whose length or hash is wrong fails that front, and the next one is
   tried. Redirects are refused.
5. Unpacks into a new folder under `storeDir` and renames it to
   `<seq>-<first 16 hex of sha256>`.

Unpacking accepts regular files and directories only. Names must be relative
slash paths with no `..`, backslash, colon or control character. A file may
appear once. There are limits of 512 entries and 32 MiB unpacked. `bundle.hbc`
must exist at the root and must not be empty. The gzip stream is read to its
end, so its own checksum and length are checked too. Anything else rejects
the whole archive and leaves nothing behind.

| `Action()` | Meaning |
| --- | --- |
| `none` | Nothing in the offer is for this install. Not an error. |
| `install` | Unpacked. `Directory()`, `BundlePath()` and `BundleSHA256()` are set. |
| `tombstone` | Go back to the built-in bundle. `Seq()` is set. |

A failure that comes after a descriptor was chosen also sets `Seq()`, so a
host can stop asking for an archive that can never unpack.

A failed result has an `ErrorKind()`: the broker operation's network kinds,
or `verification` (no acceptable signature or descriptor), `integrity` (no
front served the signed bytes), `archive` (the signed archive breaks the
unpack rules), `storage` (the volume refused a write or the move into
place; the same bundle can be offered again), `validation`. After a failure
the app keeps the bundle it has.

What the binding leaves to the host:

- `storeDir` must be absolute and app-private, and one offer runs at a time
  for it.
- The binding keeps no state. The host remembers `highestSeenSeq`, including
  for a bundle that failed its trial, and passes it in.
- The host decides which bundle to load, checks `BundleSHA256()` before
  loading, and removes folders it no longer uses.

## Hosts

The Android and iOS hosts own everything the binding leaves out. They follow
one set of rules, written as cases in `testdata/ota_state_vectors.json` and
run by both (`OtaStateVectorsTest.kt`, `OtaStateVectorsTests.swift`).

| | Android | iOS |
| --- | --- | --- |
| Rules | `ota/OtaState.kt` | `OpenRung/OtaState.swift` |
| Store | `ota/OtaStore.kt` | `OpenRung/OtaStore.swift`, `OtaBundles.swift` |
| Offers | `ota/OtaOffers.kt`, `NativeOtaTransport.kt` | `OpenRung/OtaOffers.swift` |
| Bridge | `bridge/OpenRungOtaModule.kt` | `OpenRung/OpenRungOtaModule.swift` |
| Start hook | `MainApplication.kt` | `AppDelegate.swift` |

**The store** is a folder in app-private storage (`files/ota`, or
`Application Support/ota`, excluded from backup). It holds the unpacked
bundles and `state.json`: the build, the highest sequence number acted on,
the preview switch, and at most one bundle with its folder name, the hash of
its `bundle.hbc` and a status.

**At each process start** the host decides once which bundle React Native
loads, and writes that decision before it returns:

| State found | Start loads |
| --- | --- |
| No state, an unreadable one, or one for another build | The built-in bundle. A new build keeps only the preview switch. |
| No bundle | The built-in bundle. |
| `pending` | That bundle, now on `trial`. |
| `trial`, started once without a healthy report | That bundle, one more time. |
| `trial`, started twice without a healthy report | The built-in bundle. The bundle is given up. |
| `good` | That bundle, and the start is counted. |
| `good`, started five times in a row without a healthy report | The built-in bundle. The bundle is given up. |
| A preview bundle while the preview switch is off | The built-in bundle. The bundle is dropped. |

Before it loads a bundle the host checks the file against its recorded hash.
A missing or changed file is given up. If the decision cannot be written, the
built-in bundle loads: a trial that cannot be counted is not started. After
the decision the host deletes every folder in the store except the one it
loads. Debug builds never load a bundle from the store.

A bundle that was given up is not tried again, and nothing falls back to an
earlier OTA bundle: the fallback is always the bundle inside the app.

What a failing bundle looks like differs by platform. A bundle that throws
while it loads ends the process on Android. On iOS the app stays on its
launch screen until it is closed. Either way no healthy report is made, and
the second such start is the last.

**While the app runs:**

- JavaScript reports a healthy start once the app has stayed up for five
  seconds (`OTA_HEALTHY_AFTER_MS`). That turns a `trial` bundle `good` and
  clears the count of unconfirmed starts. A bundle that was healthy once is
  still counted, because the bundle itself carries the offers: one that can
  no longer start could not otherwise be replaced.
- An installed bundle becomes `pending` and starts at the next cold start. A
  running UI is never reloaded, and the running bundle's folder stays until
  then.
- A tombstone drops the recorded bundle; the built-in one loads at the next
  start.
- An `archive` failure records the sequence number as seen. Any other failure
  changes nothing, so the same offer is tried again later.
- An install or a tombstone whose state change cannot be written is reported
  as a `storage` failure and did not happen: the next offer does it again.
- Turning the preview switch off drops a preview bundle at the next start,
  whether it was running or still pending.

**Bridge module `OpenRungOta`** (both platforms; absent on desktop):

| Method | Result |
| --- | --- |
| `offer(offersJson)` | `{action, seq, errorKind}`. Never rejects. Offers run one at a time. |
| `markHealthy()` | — |
| `setCanaryEnabled(enabled)` | The value now stored. |
| `getStatus()` | `{build, runningSeq, pendingSeq, canaryEnabled}` |

**TypeScript** (`src/native/OpenRungOta.ts`) is a courier. The update check
(`src/state/updateCheck.ts`) hands the `ota` list of its own platform section
to `offer`, from a **verified** manifest only: after each successful check,
and once at launch from the cached manifest so a failed download is retried.
The list is passed as text and never read on this side. The Debug screen
carries the preview switch, and About shows `· r<seq>` next to the version
while an OTA bundle runs.

## Building and signing

`scripts/ota.mjs` is the one way a bundle is built and a descriptor signed.
It uses only Node built-ins.

| Command | What it does |
| --- | --- |
| `build --platform android\|ios --source TAG` | Builds the archive of a tag in a clean folder, with its own `npm ci`, and prints its hash, size, the build it is for and its content digest. Without `--source` it builds the checkout as it is. |
| `digest ARCHIVE` | Prints the content digest of an archive. |
| `guard --source REF` | Refuses a source that changes more than an over-the-air bundle can deliver. |
| `sign --platform P --seq N --archive ARCHIVE --source TAG [--canary]` | Signs a descriptor and writes `release/ota/<platform>-<build>.json`. |
| `sign --platform P --seq N --tombstone` | Signs a tombstone the same way. |
| `check` | Verifies the signing vectors and every descriptor under `release/ota`. Runs in CI (`npm run ota:check`). |
| `verify [--archives DIR]` | Proves each committed descriptor's archive is what its source tag builds. Runs in CI on a pull request that changes `release/ota`. |
| `keygen` | Prints a new keypair. |

**The build recipe is fixed**, because anything else gives a different
bundle without any error:

- `node_modules` must equal `package-lock.json`. `build` refuses otherwise;
  run `npm ci` first.
- The release bundle command with a source map, assets written beside the
  bundle.
- The Hermes compiler with `-O -output-source-map` and a relative input name.
- A plain `tar` of regular files in sorted order, with no owner and no time.

On Android the bytecode this produces is byte for byte the bundle inside a
release APK built from the same source.

**Two hashes, for two jobs.** The archive's SHA-256 is what the descriptor
signs and what the app checks. It depends on the compressor, so two machines
that build the same source get different archives. The **content digest** is
a hash over every file's name, size and hash. It ignores compression, so it
is what two builds are compared by: a build on another machine or in CI that
prints the same content digest holds the same files.

**Signing.** The seed is read from `OPENRUNG_OTA_SIGNING_SEED_B64` for that
one command and from nowhere else. `sign` refuses a seed whose public key is
not pinned in the binding, since no app would accept the result, an archive
the app could not unpack, and a source tag that fails the guard. `check`
fails on a committed descriptor that does not verify against a pinned key,
or that sits in a file named for another platform or build.

`testdata/ota_tool_archive.tar.gz` is a small archive written by the tool. A
test of the tool pins its contents, and a test of the binding unpacks it, so
the two cannot drift apart on the format.

## Publishing

### What a source may change

An OTA bundle is for one store build, and that build was compiled from the
release tag `v<version>`. The source of a bundle is a public tag whose tree
differs from that release tag only in:

```
App.tsx   index.js   src/   __tests__/   docs/
```

Everything else is compiled into the store build or decides how it is built
(`android/`, `ios/`, `package.json`, the lockfile, the bundler and compiler
settings, the engine pins, the tooling). A change there cannot reach an
installed app, so `guard` refuses the source. The list is in
`OTA_SOURCE_PATHS` in `scripts/ota.mjs`. A push to an `ota/` branch runs
`guard` in CI (`ota-check.yml`).

### The descriptor file

`release/ota/<platform>-<build>.json` is the signed envelope plus, for an
archive, the source tag:

```json
{
  "schema": 1,
  "payload_b64": "…",
  "sig": "ed25519;<key_id>;<base64>",
  "source": "ota/1.1.0-r3"
}
```

`source` is outside the signature. It only says what to build for the
comparison below; a wrong tag fails there. A tombstone has no `source`. There
is one file per platform and build, at most four per platform; remove those
of builds no longer in use.

### Steps

1. Branch `ota/<version>` from the release tag `v<version>`, bring the UI
   commits over, and push a tag of the result, for example `ota/1.1.0-r3`.
2. `build --source <tag>` for each platform, then `sign`.
3. Upload each archive to the archives release, `ota-archives`, under the
   name `build` gave it, `ota-<sha256>.tar.gz`. `sign` prints the command.
4. `verify --archives build/ota` repeats locally what CI will do.
5. Open a pull request with the descriptor files. `ota-check.yml` runs
   `verify`: for each descriptor it downloads the release asset, accepts it
   only if it is the signed archive, runs `guard` on the source tag, checks
   that the tag is for the descriptor's build, builds the tag in a clean
   folder and compares content digests.
6. Merging it runs the manifest publisher (`update-manifest.yml`), which
   puts the envelopes in each platform section's `ota` list. The archive is
   already where the fronts take it from, so nothing else is uploaded.

To pull a bundle back, publish a tombstone or a fixed bundle with a higher
`seq` the same way. A tombstone needs steps 2 (`sign --tombstone`), 5 and 6
only.

The signed archive is the published one, byte for byte. CI cannot rebuild
those bytes, only the files inside, which is why the comparison uses the
content digest. The manifest key delivers a descriptor and cannot make one;
the OTA key makes one and cannot deliver it.

### The archives release

All archives are assets of one GitHub release of this repository, tagged
`ota-archives`. It is one release for every version because a front gets
only the hash from the app and must find the archive from that alone. It is
created once, as a **pre-release**:

```bash
gh release create ota-archives --prerelease --title "Over-the-air bundle archives" \
  --notes "Signed UI bundle archives, named by their SHA-256. See docs/OTA_BUNDLES.md."
```

It must stay a pre-release. The website's download link and the manifest
publisher both follow the repository's latest release, and a pre-release is
never that. Anyone who can edit releases can replace an asset, which does
not matter: every reader, the app included, accepts only the bytes a
descriptor signs.

### Serving

Each front answers `GET /api/v1/app-bundle/<sha256>` with the asset
`ota-<sha256>.tar.gz` of the archives release, and needs no header from the
app. An archive never changes, so a front may cache it without limit.
Integrity does not depend on the fronts. The routes are defined with the
fronts, in the `openrung` repository (`deploy/broker-proxy`); an app can
download a bundle only once they are deployed.

## Exercising it locally

`OPENRUNG_OTA_DEV_FRONT=http://127.0.0.1:<port>` (or `10.0.2.2` for the
Android emulator) makes either engine build script produce an engine that
accepts the committed **test** key and fetches bundles from that origin
alone. Anyone can sign with the test key, so such an engine is for a
developer's own device and must never be distributed. Three things keep it
out of a release:

- The scripts accept only an origin on the build machine and refuse the
  variable in CI.
- The binding exports exactly one marker, `OpenRungOtaProductionEngine` or
  `OpenRungOtaDevelopmentEngine`.
- Gradle and Xcode run `scripts/check-ota-engine.py` against the generated
  binding. Release packaging requires the production marker. Rebuild older
  engines with the platform's `build-libbox-release.sh` before packaging.

For local testing, `-PopenrungAllowOtaDevEngine` lets Android use a development
engine with the debug signing key and the application id suffix `.otadev`.
On iOS only simulator builds accept a development engine, in Debug or with
`OPENRUNG_ALLOW_OTA_DEV_ENGINE=YES`. Device builds and archives always require
a production engine, including Debug archives.
