import { NativeModules } from 'react-native';

import { isDesktop } from './OpenRungDesktop';

/**
 * Over-the-air UI bundles (docs/OTA_BUNDLES.md). This side is a courier: it hands the update
 * manifest's `ota` list to native and reports a healthy start. Verifying a descriptor,
 * downloading a bundle and choosing which one loads are native, so a bundle can never approve
 * its own replacement. Nothing here throws, and a build without the module does nothing.
 */
interface OpenRungOtaModule {
  offer(offersJson: string): Promise<unknown>;
  markHealthy(): Promise<unknown>;
  setCanaryEnabled(enabled: boolean): Promise<unknown>;
  getStatus(): Promise<unknown>;
}

const nativeModule = isDesktop
  ? null
  : ((NativeModules as Record<string, unknown>).OpenRungOta as OpenRungOtaModule | null | undefined);

/** How long the app must stay up before the running bundle is reported healthy. */
export const OTA_HEALTHY_AFTER_MS = 5_000;

export interface OtaStatus {
  /** "<version>+<build number>" of the native build. */
  build: string;
  /** Sequence number of the over-the-air bundle running now; null for the built-in bundle. */
  runningSeq: number | null;
  /** Sequence number of a bundle that starts at the next launch, if any. */
  pendingSeq: number | null;
  /** The preview switch: whether this install takes canary bundles. */
  canaryEnabled: boolean;
}

/** Hands the manifest's `ota` list to native, verbatim. Call it only for a verified manifest. */
export async function offerOtaBundles(offersJson: string): Promise<void> {
  try {
    await nativeModule?.offer(offersJson);
  } catch {
    // Fail open: the app keeps the bundle it has.
  }
}

/** Reports that the running bundle started and stayed up. */
export async function markOtaHealthy(): Promise<void> {
  try {
    await nativeModule?.markHealthy();
  } catch {
    // Fail open: an unreported start only counts against a bundle on trial.
  }
}

function asSeq(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Null when this build has no OTA module or the lookup failed. */
export async function otaStatus(): Promise<OtaStatus | null> {
  try {
    const raw = await nativeModule?.getStatus();
    if (typeof raw !== 'object' || raw === null) {
      return null;
    }
    const record = raw as Record<string, unknown>;
    if (typeof record.build !== 'string') {
      return null;
    }
    return {
      build: record.build,
      runningSeq: asSeq(record.runningSeq),
      pendingSeq: asSeq(record.pendingSeq),
      canaryEnabled: record.canaryEnabled === true,
    };
  } catch {
    return null;
  }
}

/** Sets the preview switch and returns the value now stored, or null when it could not be set. */
export async function setOtaCanaryEnabled(enabled: boolean): Promise<boolean | null> {
  try {
    const stored = await nativeModule?.setCanaryEnabled(enabled);
    return typeof stored === 'boolean' ? stored : null;
  } catch {
    return null;
  }
}
