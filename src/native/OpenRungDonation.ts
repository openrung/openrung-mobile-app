import { NativeModules } from 'react-native';

import { deviceRegion } from '../model/splitTunnelDefaults';

/** 'failed' means that the card was not charged; 'unknown' means that it may have been. */
export type DonationOutcome = 'paid' | 'cancelled' | 'failed' | 'unknown';

interface OpenRungDonationModule {
  canDonate(): Promise<boolean>;
  donate(dollars: number, label: string): Promise<DonationOutcome>;
}

/** iOS only (contract §3). */
const nativeModule = (NativeModules as Record<string, unknown>)
  .OpenRungDonation as OpenRungDonationModule | null | undefined;

/** Regions where donations go through Every.org only. */
const EVERY_ORG_REGIONS = ['CN', 'IR'];

/** Whether this device can donate with Apple Pay. Where it cannot, donations go to Every.org. */
export async function canDonateWithApplePay(): Promise<boolean> {
  return (
    nativeModule != null &&
    !EVERY_ORG_REGIONS.includes(deviceRegion()) &&
    nativeModule.canDonate()
  );
}

/** Opens the Apple Pay sheet, on which `label` names the donation. Resolves when it has closed. */
export async function donateWithApplePay(
  dollars: number,
  label: string,
): Promise<DonationOutcome> {
  return nativeModule == null ? 'failed' : nativeModule.donate(dollars, label);
}
