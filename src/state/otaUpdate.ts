import type { ConnectionStatus } from '../native/types';

/**
 * Over-the-air UI updates: when to look for one (docs/OTA_UPDATES.md).
 *
 * The app looks for a new JavaScript bundle only while the tunnel is connected, so the request
 * travels through a relay like any other traffic. A bundle that is found is downloaded and
 * verified by the native updater and starts at the next cold start; this module never reloads the
 * app. Every failure leaves the app as it was.
 *
 * The updater itself is passed in, which keeps this file free of the native module: the desktop
 * client compiles this source tree and has no such module.
 */

/** The part of the updater this module uses. */
export interface OtaClient {
  /** Resolves null when the running bundle is the newest for this app version. */
  checkForUpdate(): Promise<OtaAvailableUpdate | null>;
}

export interface OtaAvailableUpdate {
  /** Downloads, verifies and stages the bundle for the next cold start. */
  updateBundle(): Promise<unknown>;
}

export interface OtaUpdateOptions {
  client: OtaClient;
  status: () => ConnectionStatus;
  subscribe: (listener: () => void) => () => void;
  intervalMs: number;
  now?: () => number;
}

/** Starts watching the connection; returns the function that stops it. */
export function watchForOtaUpdates(options: OtaUpdateOptions): () => void {
  const { client, status, subscribe, intervalMs, now = Date.now } = options;
  let lastCheckAtMs: number | null = null;
  let inFlight = false;

  const checkIfDue = (): void => {
    if (inFlight || status() !== 'connected') {
      return;
    }
    const startedAtMs = now();
    if (lastCheckAtMs !== null && startedAtMs - lastCheckAtMs < intervalMs) {
      return;
    }
    inFlight = true;
    client
      .checkForUpdate()
      .then(update => {
        // Only an answered check counts, so a failed one is retried at the next connect.
        lastCheckAtMs = startedAtMs;
        return update?.updateBundle();
      })
      .catch(() => {})
      .finally(() => {
        inFlight = false;
      });
  };

  const unsubscribe = subscribe(checkIfDue);
  checkIfDue();
  return unsubscribe;
}
