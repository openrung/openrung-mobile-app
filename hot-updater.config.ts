// Deploys over-the-air UI bundles (docs/OTA_UPDATES.md). Read by `npx hot-updater`, on the
// operator's machine only: the values come from the ignored .env.hotupdater, and the signing
// key from a file that never leaves that machine.
import { existsSync } from 'node:fs';
import { d1Database, r2Storage } from '@hot-updater/cloudflare';
import { reactNativeCli } from '@hot-updater/react-native/adapter';
import { defineConfig, localSecrets, secret } from 'hot-updater';

if (existsSync('.env.hotupdater')) {
  process.loadEnvFile('.env.hotupdater');
}

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set (see docs/OTA_UPDATES.md)`);
  }
  return value;
};

export default defineConfig({
  build: reactNativeCli({ enableHermes: true }),
  storage: r2Storage({
    bucketName: env('HOT_UPDATER_CLOUDFLARE_R2_BUCKET_NAME'),
    accountId: env('HOT_UPDATER_CLOUDFLARE_ACCOUNT_ID'),
    credentials: {
      accessKeyId: secret('HOT_UPDATER_CLOUDFLARE_R2_ACCESS_KEY_ID'),
      secretAccessKey: secret('HOT_UPDATER_CLOUDFLARE_R2_SECRET_ACCESS_KEY'),
    },
  }),
  database: d1Database({
    databaseId: env('HOT_UPDATER_CLOUDFLARE_D1_DATABASE_ID'),
    accountId: env('HOT_UPDATER_CLOUDFLARE_ACCOUNT_ID'),
    cloudflareApiToken: secret('HOT_UPDATER_CLOUDFLARE_API_TOKEN'),
  }),
  secrets: localSecrets(),
  updateStrategy: 'appVersion',
  signing: { enabled: true, privateKeyPath: env('OPENRUNG_OTA_SIGNING_KEY_FILE') },
});
