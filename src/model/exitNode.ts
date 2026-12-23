/**
 * Relay class shown as a badge wherever a relay appears: 'foundation' renders as the
 * green "official" badge, 'volunteer' as the orange one. The broker wire field is
 * `node_class`; absence or an unknown value collapses to 'volunteer', exactly like the
 * native Kotlin/Swift decoders.
 */
export type RelayNodeClass = 'foundation' | 'volunteer';

/** One relay inside an [ExitNodeRegion]: just what the picker UI needs. */
export interface ExitNodeRelay {
  id: string; // broker relay id — what connect-to-this-relay targets
  label: string | null; // friendly name (operator-supplied or generated); null on older brokers
  nodeClass: RelayNodeClass;
}

/**
 * One located exit spot on the exit-node map. Relays are grouped by the broker-served
 * exit location (country + city), so a single marker may stand for several nodes (`nodeCount`,
 * with the individual relays listed in `relays` for the list view's per-relay picker).
 * Coordinates come straight from the broker and are city-level accurate at best — the map must
 * not imply street-level precision.
 */
export interface ExitNodeRegion {
  countryCode: string; // ISO 3166-1 alpha-2, uppercase — what tap-to-connect targets
  countryName: string;
  city: string | null; // null when the broker only knows the country
  latitude: number;
  longitude: number;
  nodeCount: number;
  relays: ExitNodeRelay[]; // broker order; nodeCount === relays.length
}

/**
 * The recents entry that describes the connected relay, or null. The tunnel records the
 * connected relay at the head of the recents, but a relay without a location adds no entry, so
 * the head may still be the previous session's. The bridge state carries no relay id to compare,
 * and names are not unique (operators choose them), so the entry must match on both the relay's
 * name and its location string — native writes the same string to the entry's `label` and to
 * `relayLabel`.
 */
export function sessionRecent<
  Recent extends { relayName?: string; label: string },
>(relayName: string | null, relayLabel: string | null, recents: readonly Recent[]): Recent | null {
  const head = recents[0];
  return relayName != null &&
    relayLabel != null &&
    head != null &&
    head.relayName === relayName &&
    head.label === relayLabel
    ? head
    : null;
}

/**
 * Where the connected relay sits on the exit-node map: its region's marker when the loaded
 * directory lists the relay, else the coordinates native recorded for the session (a country
 * centroid). Null when neither is known — native records 0,0 for an unlocated relay.
 */
export function connectedRelayLngLat(
  recent: { relayId?: string; latitude: number; longitude: number } | null,
  regions: ExitNodeRegion[],
): [number, number] | null {
  if (recent == null) {
    return null;
  }
  const region =
    recent.relayId == null
      ? undefined
      : regions.find(candidate => candidate.relays.some(relay => relay.id === recent.relayId));
  const { latitude, longitude } = region ?? recent;
  return latitude === 0 && longitude === 0 ? null : [longitude, latitude];
}

/** One country of the location list, with every relay the directory has there. */
export interface ExitNodeCountry {
  countryCode: string;
  countryName: string;
  /** Known cities, alphabetical. Empty when the country is all the broker knows. */
  cities: string[];
  relays: { relay: ExitNodeRelay; region: ExitNodeRegion }[];
}

/** The directory's city-level regions merged into countries, sorted by country then city. */
export function groupByCountry(regions: readonly ExitNodeRegion[]): ExitNodeCountry[] {
  const countries = new Map<string, ExitNodeCountry>();
  const sorted = [...regions].sort(
    (a, b) =>
      a.countryName.localeCompare(b.countryName) || (a.city ?? '').localeCompare(b.city ?? ''),
  );
  for (const region of sorted) {
    let country = countries.get(region.countryCode);
    if (country == null) {
      const { countryCode, countryName } = region;
      country = { countryCode, countryName, cities: [], relays: [] };
      countries.set(countryCode, country);
    }
    // A city state's city says nothing its country does not.
    if (region.city != null && region.city !== region.countryName) {
      country.cities.push(region.city);
    }
    country.relays.push(...region.relays.map(relay => ({ relay, region })));
  }
  return [...countries.values()];
}

// One code point per class test; `for..of` iterates code points, so astral-plane
// format characters (e.g. U+E00xx tags) are classified whole, never as surrogates.
const CONTROL_OR_FORMAT = /[\p{Cc}\p{Cf}]/u;
const SPACE_SEPARATOR = /[\p{Zs}\u2028\u2029]/u;
const MAX_RELAY_NAME_CODE_POINTS = 24;
// Fallback ids are shortened harder than labels: 12 code points reads as a compact
// handle ("03a7324205e2") in the pill/list rather than a hex wall.
const ID_FALLBACK_CODE_POINTS = 12;

/**
 * Renders operator-supplied relay label text safe for the UI: control/format
 * code points stripped (a bidi override could reorder or spoof surrounding
 * text), space-separator runs collapsed, clamped to 24 code points. Same
 * rules as the native `RelayDescriptor.displayName()` sanitizers (Kotlin and
 * Swift) — keep all three in sync.
 */
export function sanitizeRelayName(
  raw: string,
  maxCodePoints: number = MAX_RELAY_NAME_CODE_POINTS,
): string {
  let collapsed = '';
  let pendingSpace = false;
  for (const ch of raw) {
    if (CONTROL_OR_FORMAT.test(ch)) {
      continue;
    }
    if (SPACE_SEPARATOR.test(ch)) {
      pendingSpace = collapsed.length > 0;
      continue;
    }
    if (pendingSpace) {
      collapsed += ' ';
      pendingSpace = false;
    }
    collapsed += ch;
  }
  return Array.from(collapsed).slice(0, maxCodePoints).join('').trimEnd();
}

/**
 * Display name for a single relay wherever one is shown (list picker child
 * rows and their accessibility labels): the sanitized friendly label, or —
 * when nothing printable remains — the sanitized broker id with its `relay_`
 * prefix dropped, clamped to 12 code points. The native
 * `RelayDescriptor.displayName()` implementations use the identical fallback
 * so a label-less relay reads the same before and after connection.
 */
export function relayDisplayName(relay: ExitNodeRelay): string {
  const sanitized = relay.label != null ? sanitizeRelayName(relay.label) : '';
  if (sanitized !== '') {
    return sanitized;
  }
  return sanitizeRelayName(relay.id.replace(/^relay_/, ''), ID_FALLBACK_CODE_POINTS);
}

/** Load state of the exit-node map directory (the list of available exit-node regions). */
export type DirectoryStatus = 'idle' | 'loading' | 'loaded' | 'failed';
