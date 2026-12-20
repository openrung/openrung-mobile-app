import { HotUpdater } from '@hot-updater/react-native';

import { AppConfig } from '../config';
import { watchForOtaUpdates } from './otaUpdate';
import { getAppState, subscribeAppState } from './store';

/**
 * Connects the over-the-air update policy (otaUpdate.ts) to the native updater. Imported only by
 * index.js, the Android and iOS entry point: the desktop client has no native updater.
 */
export function startOtaUpdates(): void {
  const baseURL = AppConfig.OTA_UPDATE_URL;
  if (baseURL === null) {
    return;
  }
  const hotUpdater = HotUpdater.init({ baseURL, onError: () => {} });
  watchForOtaUpdates({
    client: {
      checkForUpdate: () => hotUpdater.checkForUpdate({ updateStrategy: 'appVersion' }),
    },
    status: () => getAppState().native.status,
    subscribe: subscribeAppState,
    intervalMs: AppConfig.OTA_CHECK_INTERVAL_MS,
  });
}
