import { NativeModules, Platform } from 'react-native';

import { isDesktop } from './OpenRungDesktop';

interface OpenRungInstallSourceModule {
  getStoreUpdateUrls(): Promise<unknown>;
}

const nativeModule = (NativeModules as Record<string, unknown>)
  .OpenRungInstallSource as OpenRungInstallSourceModule | null | undefined;

let storeUrls: Promise<readonly string[]> | null = null;

/**
 * The store listing URLs, in the order to try them, when the store that installed this build owns
 * its updates (Google Play on Android). Empty for every other install, so it keeps its pinned
 * direct download. Android-only: iOS, the desktop client, Jest and a binary without the module
 * resolve empty. The installer cannot change while the app runs, so the first answer is kept.
 */
export function storeUpdateUrls(): Promise<readonly string[]> {
  if (storeUrls === null) {
    storeUrls =
      Platform.OS !== 'android' || isDesktop || nativeModule == null
        ? Promise.resolve([])
        : nativeModule.getStoreUpdateUrls().then(
            urls =>
              Array.isArray(urls) && urls.every(url => typeof url === 'string') ? urls : [],
            () => [],
          );
  }
  return storeUrls;
}
