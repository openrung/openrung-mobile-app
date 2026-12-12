import { NativeModules, Platform } from 'react-native';

import { isDesktop } from './OpenRungDesktop';

interface OpenRungInstallSourceModule {
  isPlayInstall(): Promise<unknown>;
  openPlayListing(): Promise<void>;
}

const nativeModule = (NativeModules as Record<string, unknown>)
  .OpenRungInstallSource as OpenRungInstallSourceModule | null | undefined;

/**
 * Where this build updates from:
 * - 'play'    — Google Play installed it, so it must update through its Play listing;
 * - 'default' — the build's pinned APP_UPDATE_URL (iOS, the desktop client, and Android installs
 *               that no store owns);
 * - 'unknown' — Android could not say. Callers treat it like 'play' and never offer the direct
 *               download.
 */
export type InstallSource = 'play' | 'default' | 'unknown';

let known: 'play' | 'default' | null = null;

/**
 * Asks Android once per session for the install source. A definite answer is kept, because the
 * installer cannot change while the app runs; a failed lookup is not, so the next call retries.
 */
export async function installSource(): Promise<InstallSource> {
  if (Platform.OS !== 'android' || isDesktop) {
    return 'default';
  }
  if (known !== null) {
    return known;
  }
  if (nativeModule == null) {
    return 'unknown';
  }
  try {
    const play = await nativeModule.isPlayInstall();
    if (typeof play === 'boolean') {
      known = play ? 'play' : 'default';
      return known;
    }
  } catch {
    // Fall through: the lookup failed, which is not the same as "no store owns this install".
  }
  return 'unknown';
}

/**
 * Opens the pinned Play listing: in the Play Store app by name (another store can handle market://
 * links), else on the Play website. Rejects when the module is missing or nothing can open it.
 */
export async function openPlayListing(): Promise<void> {
  if (nativeModule == null) {
    throw new Error('the Play listing cannot be opened on this platform');
  }
  await nativeModule.openPlayListing();
}
