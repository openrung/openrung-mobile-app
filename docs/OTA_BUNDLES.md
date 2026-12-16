# Over-the-air UI bundles

An over-the-air (OTA) bundle replaces the app's JavaScript bundle without a
store release. It can change TypeScript and bundled images. It cannot change
native code, the engine, permissions or the bridge.

> **Status: binding only.** The Go binding below exists and is tested. No
> host calls it, no host loads a downloaded bundle, no signing key is pinned
> and nothing publishes bundles. With no pinned key every offer fails
> verification, so the feature is off.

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
