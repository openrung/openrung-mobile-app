import type { ExitNodeRegion } from './exitNode';

/**
 * Where the next connect goes. 'auto' lets the broker and connectcore pick any relay; 'country'
 * keeps that freedom within one country, so a dead relay there is replaced by another one;
 * 'relay' pins one exact relay and fails if that relay cannot be reached.
 */
export type ConnectionTarget =
  | { kind: 'auto' }
  | { kind: 'country'; countryCode: string; countryName: string }
  | {
      kind: 'relay';
      countryCode: string;
      relayId: string;
      relayName: string;
      /** "City, Country", or the country alone. */
      location: string;
    };

export const AUTO_TARGET: ConnectionTarget = { kind: 'auto' };

/** "City, Country" for a region, or the country alone when the broker knows no city. */
export function regionLabel(region: Pick<ExitNodeRegion, 'city' | 'countryName'>): string {
  return region.city != null && region.city !== region.countryName
    ? `${region.city}, ${region.countryName}`
    : region.countryName;
}
