/**
 * A build that has an over-the-air update URL must also carry the bundle-signing public key in
 * both native projects: without the key the native updater installs unsigned bundles.
 */
import { AppConfig } from '../../src/config';

declare const __dirname: string;
declare const require: (id: string) => unknown;

const { readFileSync } = require('fs') as {
  readFileSync: (file: string, encoding: 'utf8') => string;
};
const read = (relative: string) => readFileSync(`${__dirname}/../../${relative}`, 'utf8');

const PEM = /-----BEGIN PUBLIC KEY-----[A-Za-z0-9+/=\s]+-----END PUBLIC KEY-----/;

function androidPublicKey(): string | null {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const match = manifest.match(
    /<meta-data\s+android:name="com\.hotupdater\.PUBLIC_KEY"\s+android:value="([^"]*)"/,
  );
  return match?.[1].match(PEM)?.[0] ?? null;
}

function iosPublicKey(): string | null {
  const plist = read('ios/OpenRung/Info.plist');
  const match = plist.match(/<key>HOT_UPDATER_PUBLIC_KEY<\/key>\s*<string>([^<]*)<\/string>/);
  return match?.[1].match(PEM)?.[0] ?? null;
}

const normalized = (pem: string | null) => pem?.replace(/\s+/g, '') ?? null;

describe('over-the-air update configuration', () => {
  it('uses HTTPS for the update URL', () => {
    const url = AppConfig.OTA_UPDATE_URL;
    expect(url === null || url.startsWith('https://')).toBe(true);
  });

  it('carries the same signing key on both platforms whenever a URL or a key is set', () => {
    const android = normalized(androidPublicKey());
    const ios = normalized(iosPublicKey());
    if (AppConfig.OTA_UPDATE_URL !== null) {
      expect(android).not.toBeNull();
    }
    expect(ios).toEqual(android);
  });
});
