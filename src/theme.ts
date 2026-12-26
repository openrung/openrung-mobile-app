import { Platform } from 'react-native';

import type { ConnectionStatus } from './native/types';

/** Terminal-green-on-black palette, hex-for-hex from the production Compose UI (contract §5). */
export const palette = {
  /** Screen background. */
  screen: '#030604',
  /** Panel/card background. */
  panel: '#07110B',
  /** All 1dp panel borders (dim green). */
  borderDim: '#294F35',
  /** Titles, accents, buttons, markers, icons. */
  terminalGreen: '#65F58A',
  /** Body text. */
  bodyText: '#D8FFE0',
  /** Subtitle / dim / footer text. */
  dimText: '#7DA989',
  /** Relay line text. */
  relayLine: '#A5F2B5',
  /** Text on green buttons. */
  onGreenText: '#061008',
  /** Console error text. */
  consoleError: '#FFA0A0',
  /** Map chip text in the FAILED state. */
  chipFailedText: '#FFC0C0',
  /** Map chip background: panel black at 80% alpha (Compose 0xCC07110B -> RN #RRGGBBAA). */
  chipBackground: '#07110BCC',
  /** FAB container. */
  fabBackground: '#0D1C12',
} as const;

/**
 * Reserved for the wordmark and for machine data: relay names, the session clock, versions,
 * endpoints and the debug console. Everything people read uses the system font (no `fontFamily`),
 * which every supported script has a proper face for.
 */
export const monoFont = Platform.select({ ios: 'Menlo', default: 'monospace' });

/**
 * Text roles. No letter spacing anywhere: it pulls the joined letters of Arabic and Persian apart.
 * No fixed line heights on one-line roles either: stacked Burmese letters would be clipped. Text
 * with one is drawn by `components/Text`, which leaves it out in Burmese.
 * Labels start where their row starts ('left' is the start edge; React Native mirrors it), even
 * when a Persian or Arabic one sits in a left-to-right layout. Paragraphs follow their script.
 */
export const type = {
  screenTitle: { color: palette.bodyText, fontSize: 30, fontWeight: '700', textAlign: 'left' },
  headline: { color: palette.bodyText, fontSize: 22, fontWeight: '700', textAlign: 'left' },
  rowTitle: { color: palette.bodyText, fontSize: 16, fontWeight: '500', textAlign: 'left' },
  rowDetail: { color: palette.dimText, fontSize: 13, textAlign: 'left' },
  sectionHeader: { color: palette.dimText, fontSize: 13, fontWeight: '600', textAlign: 'left' },
  paragraph: { color: palette.bodyText, fontSize: 15, lineHeight: 23 },
  button: { fontSize: 16, fontWeight: '700' },
} as const;

/**
 * Product design tokens layered on top of the terminal palette. The hex
 * palette above stays byte-for-byte identical to production; everything the
 * redesigned shell adds (glass surfaces, glows, radii, tab bar) lives here so
 * a future reskin only touches this block.
 */
export const tokens = {
  /** Translucent panel used for cards floating over the map. */
  glass: 'rgba(7, 17, 11, 0.95)',
  /** Denser glass for the tab bar (map stays faintly visible beneath). */
  glassDense: 'rgba(3, 6, 4, 0.92)',
  /** Hairline borders on glass surfaces. */
  glassBorder: 'rgba(41, 79, 53, 0.9)',
  /** Hairlines between the rows of a list. */
  rowDivider: 'rgba(41, 79, 53, 0.55)',
  /** Fill of a row under the finger, or under the pointer on desktop. */
  rowPressed: 'rgba(101, 245, 138, 0.08)',
  /** Fill behind the current choice and of outlined buttons. */
  accentFill: 'rgba(101, 245, 138, 0.10)',
  /** Neon glow color (iOS shadowColor; borders/rings elsewhere). */
  glow: 'rgba(101, 245, 138, 0.55)',
  /** Softer glow for idle/ambient elements. */
  glowSoft: 'rgba(101, 245, 138, 0.25)',
  /** Status-dot color while connecting/preparing/disconnecting. */
  working: '#EAF565',
  /** Volunteer relay-class badge (orange sibling of the neon green/amber family). */
  volunteer: '#F5A565',
  /** Corner radii. */
  radiusSm: 10,
  radiusMd: 16,
  radiusLg: 22,
  /** Fixed tab-bar content height (safe-area inset is added below it). */
  tabBarHeight: 62,
  /**
   * Fixed width of the tab bar when it runs as a navigation rail (wide layout).
   * Wide enough for the longest tab label in any language on one line.
   */
  navRailWidth: 132,
  /** Screen edge padding. */
  edge: 20,
  /**
   * Widest column for interactive content (cards, lists, panels). Regular-width windows —
   * iPad, the iPhone Duo inner display — center it instead of stretching controls edge to edge.
   */
  contentMaxWidth: 520,
} as const;

/**
 * Status-dot colour for live-status readouts (connect card, relay-count chip):
 * green when connected, amber while working, red on failure, dim when idle.
 */
export function statusDotColor(status: ConnectionStatus): string {
  switch (status) {
    case 'connected':
      return palette.terminalGreen;
    case 'preparing':
    case 'connecting':
    case 'disconnecting':
      return tokens.working;
    case 'failed':
      return palette.consoleError;
    case 'disconnected':
      return palette.dimText;
  }
}
