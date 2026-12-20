# Over-the-air UI updates

The Android and iOS apps can replace their JavaScript bundle without a store release, using
[hot-updater](https://github.com/gronxb/hot-updater). The desktop client is not covered.

**Status: off.** `AppConfig.OTA_UPDATE_URL` is `null` and no signing key is pinned, so a build
makes no update request and runs the bundle it shipped with. [Turning it on](#turning-it-on)
lists what has to change.

## What an update may contain

Only what lives in the JavaScript bundle: text, translations, layout, styling and fixes to
screens. Connection behaviour belongs to the Go engine and the native hosts and needs a store
release. So does anything that adds or changes a feature: Apple's review guideline 2.5.2 does
not allow downloaded code to do that.

A bundle is built for one app version and must only use native code that exists in that
version's store build. Build it from that version's release tag plus the JavaScript change.

## How it works

1. **Start.** A release build asks the native updater which bundle to run
   (`MainApplication.kt`, `AppDelegate.swift`). It gets the newest bundle that was downloaded and
   verified, or the one inside the app. Debug builds load from Metro.
2. **Check.** The app looks for an update only while the tunnel is connected, at most once every
   `OTA_CHECK_INTERVAL_MS` per app process (`src/state/otaUpdate.ts`). It does not check at
   launch.
3. **Download.** The native updater downloads the bundle and its assets, checks each file's
   signature against the pinned public key, and keeps the bundle for the next start. A bundle
   that fails the check is discarded and not fetched again.
4. **Apply.** The new bundle runs at the next cold start. The app is never reloaded while it is
   in use.
5. **Recover.** A new bundle is on trial until its first screen appears. If it fails before
   that, the updater goes back to the previous bundle in the same launch and does not try the
   failed one again.

Every failure leaves the app running what it ran before.

## Trust

- Bundles are signed with an RSA key that stays on the operator's machine. It is never given to
  CI or to the update server.
- The app pins the public key in `ios/OpenRung/Info.plist` (`HOT_UPDATER_PUBLIC_KEY`) and
  `android/app/src/main/AndroidManifest.xml` (`com.hotupdater.PUBLIC_KEY`).
- **A build without the key installs unsigned bundles.** The update URL and the key therefore
  ship together; `__tests__/core/otaConfig.test.ts` fails when a URL is set without the key, or
  when the two platforms carry different keys.
- The update server is not trusted for integrity. Whoever controls it can withhold an update or
  serve an older bundle that carries a valid signature; it cannot make the app run anything
  else.
- The update URL is pinned in `src/config.ts` and is never taken from the network.

## Things to know

- After a launch that ended in a crash which did not roll back, the native updater makes one
  update check of its own at the next start, whatever the connection state. It only does so on
  a device that has completed a check before.
- A download that has started continues if the tunnel disconnects.
- The app does not use hot-updater's reporting or remote-configuration plugins, and sends no
  credential: the server's client routes are public.

## The server

hot-updater's Cloudflare layout: a Worker that answers update checks, a D1 database and a
private R2 bucket. `npx hot-updater infra scaffold` extracts the Worker and its setup checklist.
The Worker's address is the value of `OTA_UPDATE_URL`.

## Turning it on

One store release has to carry all of this:

1. Create the signing key on the operator's machine and keep the private half there:

   ```sh
   openssl genrsa -out ota-signing-key.pem 4096
   openssl rsa -in ota-signing-key.pem -pubout
   ```

2. Add the public key to both native files named under [Trust](#trust), by hand. Do not use
   `npx hot-updater keys export-public`: it rewrites every `Info.plist` under `ios/`, including
   the widget's, the tunnel extension's and the engine framework's, and drops their comments.
3. Set `OTA_UPDATE_URL` in `src/config.ts` to the Worker's HTTPS address.

## Publishing an update

On the operator's machine, with `.env.hotupdater` (ignored by git) holding the
`HOT_UPDATER_CLOUDFLARE_*` values that `hot-updater.config.ts` reads, and
`OPENRUNG_OTA_SIGNING_KEY_FILE` pointing at the private key:

```sh
git checkout v<version>          # the store release the update is for
# apply the JavaScript change
npm ci
npx hot-updater deploy -p android -t <version>
npx hot-updater deploy -p ios -t <version>
```

`-t` is the app version the bundle is for; builds of any other version ignore it. The deploy
refuses to run when the signing key does not match the public key in the native files.

To take an update back, publish the previous JavaScript again as a new bundle.

## Testing

Updates only apply in release builds. `npm test` covers when the app checks
(`__tests__/core/otaUpdate.test.ts`) and the key rule (`__tests__/core/otaConfig.test.ts`).
Signature rejection and recovery from a failing bundle belong to the native updater and need a
release build on a device or simulator, with a test server and a test key.
