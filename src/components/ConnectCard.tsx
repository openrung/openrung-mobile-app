/**
 * Floating glass control card anchored above the tab bar on the home screen:
 * a live status row and the primary connect action.
 *
 * The status row reads "● STATUS … auto select relay" until the tunnel is up. Once
 * connected it names the session instead, like the iOS widget's connected face:
 * the relay's name and country flag, its class badge, and a ticking uptime
 * clock on the trailing edge. A failed connect adds the reason on its own line
 * under the row, so it is readable without opening the debug console.
 *
 * The connect button narrates the whole connection lifecycle instead of
 * flipping between two labels:
 *
 *  - disconnected/failed: outlined, "CONNECT", or "CONNECT AUTOMATICALLY" after a relay or
 *    country the user picked could not be reached (the action is the same: no target);
 *  - preparing/connecting: a green disc grows out of the exact point the user
 *    tapped (clipped by the button), creeping towards ~85% while the tunnel
 *    is negotiated, with the live status as the label;
 *  - connected: the fill snaps to 100% — a solid green button, "DISCONNECT";
 *  - disconnecting: the fill drains back toward the last tap point.
 *
 * Label/icon are rendered twice (green for the unfilled base, dark for the
 * green fill) and crossfaded as the disc passes underneath them, so the text
 * stays legible at every fill level. All animations ride the native driver
 * (transform scale + opacity only).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { statusLabel, useStrings, type Strings } from '../i18n';
import type { ConnectionStatus, NativeVpnState } from '../native/types';
import { monoFont, palette, tokens } from '../theme';
import { countryFlag } from './countryFlag';
import { PowerIcon } from './Icons';
import { RelayClassBadge } from './RelayClassBadge';
import { SessionTimer } from './SessionTimer';
import { StatusDot } from './StatusDot';

export interface ConnectCardProps {
  status: ConnectionStatus;
  relayName: string | null;
  /** Connected relay's country (ISO 3166-1 alpha-2) for the flag; null when unknown. */
  relayCountryCode: string | null;
  /** Store stamp of the moment the tunnel entered 'connected'; null while down. */
  connectedAtMs: number | null;
  /** Why the last connect failed, already localized; shown only in the 'failed' state. */
  errorText: string | null;
  /** The last connect failed on a target the user picked; shown only in the 'failed' state. */
  offerAutomatic: boolean;
  /** Connected relay's node class (badge next to the relay name); null when not connected. */
  relayClass: NativeVpnState['relayClass'];
  isConnected: boolean;
  isWorking: boolean;
  onToggle: () => void;
}

/** Button caption per lifecycle stage (working states show the live status). */
function buttonLabel(s: Strings, status: ConnectionStatus, offerAutomatic: boolean): string {
  switch (status) {
    case 'connected':
      return s.actionDisconnect;
    case 'preparing':
    case 'connecting':
    case 'disconnecting':
      return statusLabel(s, status).toUpperCase();
    case 'disconnected':
      return s.actionConnect;
    case 'failed':
      return offerAutomatic ? s.actionConnectAutomatically : s.actionConnect;
  }
}

/** Origin + radius of the fill disc; radius always reaches the farthest corner. */
interface FillGeometry {
  x: number;
  y: number;
  r: number;
}

export const ConnectCard = React.memo(function ConnectCardComponent({
  status,
  relayName,
  relayCountryCode,
  connectedAtMs,
  errorText,
  offerAutomatic,
  relayClass,
  isConnected,
  isWorking,
  onToggle,
}: ConnectCardProps): React.JSX.Element {
  const s = useStrings();

  const sizeRef = useRef({ w: 0, h: 0 });
  const [fillGeometry, setFillGeometry] = useState<FillGeometry | null>(null);
  const fill = useRef(new Animated.Value(0)).current;

  const geometryFor = useCallback((x: number, y: number): FillGeometry => {
    const { w, h } = sizeRef.current;
    const r = Math.max(
      Math.hypot(x, y),
      Math.hypot(w - x, y),
      Math.hypot(x, h - y),
      Math.hypot(w - x, h - y),
    );
    return { x, y, r: Math.max(r, 1) };
  }, []);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      const previous = sizeRef.current;
      sizeRef.current = { w: width, h: height };
      if (previous.w === width && previous.h === height) {
        return;
      }
      // The button resized (window resize on iPad / iPhone Duo): keep the anchor but
      // re-stretch the disc so a full fill still reaches every corner.
      setFillGeometry(current => (current == null ? current : geometryFor(current.x, current.y)));
    },
    [geometryFor],
  );

  const onPressIn = useCallback(
    (event: GestureResponderEvent) => {
      // Anchor the fill at the touch point — but never move a disc that is
      // mid-growth (cancel taps while connecting would make it jump).
      if (!isWorking) {
        setFillGeometry(geometryFor(event.nativeEvent.locationX, event.nativeEvent.locationY));
      }
    },
    [isWorking, geometryFor],
  );

  // Drive the fill from the connection lifecycle.
  useEffect(() => {
    if (status === 'preparing' || status === 'connecting') {
      // Connect may also start from a map marker or a recents pill — without
      // a button tap the disc grows from the center.
      setFillGeometry(current => {
        if (current != null) {
          return current;
        }
        const { w, h } = sizeRef.current;
        return geometryFor(w / 2, h / 2);
      });
      // Creep towards "almost there" while the tunnel is negotiated…
      Animated.timing(fill, {
        toValue: 0.85,
        duration: 9000,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (status === 'connected') {
      // …and complete the fill the moment the native side reports connected.
      Animated.timing(fill, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    } else if (status === 'disconnecting') {
      Animated.timing(fill, {
        toValue: 0,
        duration: 600,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start();
    } else {
      // disconnected / failed
      Animated.timing(fill, {
        toValue: 0,
        duration: 250,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
  }, [status, fill, geometryFor]);

  const label = buttonLabel(s, status, offerAutomatic);
  // The dark copy fades in as the disc sweeps under the centered content.
  const darkContentOpacity = fill.interpolate({
    inputRange: [0, 0.45, 0.75, 1],
    outputRange: [0, 0.1, 1, 1],
  });

  return (
    <View style={styles.card}>
      <View style={styles.statusRow}>
        <StatusDot status={status} />
        {isConnected && relayName != null ? (
          <>
            <Text
              style={styles.sessionRelayText}
              numberOfLines={1}
              // The status word is not drawn in this state; keep it for screen readers.
              accessibilityLabel={`${statusLabel(s, status)}: ${relayName}`}
            >
              {relayName}
            </Text>
            {relayCountryCode != null ? (
              <Text style={styles.flag}>{countryFlag(relayCountryCode)}</Text>
            ) : null}
            {relayClass != null ? <RelayClassBadge nodeClass={relayClass} /> : null}
            <View style={styles.rowFill} />
            {connectedAtMs != null ? (
              <SessionTimer connectedAtMs={connectedAtMs} style={styles.timerText} />
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.statusText} numberOfLines={1} ellipsizeMode="tail">
              {statusLabel(s, status).toUpperCase()}
            </Text>
            <Text style={styles.relayText} numberOfLines={1}>
              {relayName ?? s.relayAuto}
            </Text>
          </>
        )}
      </View>

      {status === 'failed' && errorText != null && errorText.length > 0 ? (
        <Text
          style={styles.errorText}
          numberOfLines={4}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {s.errorLineFormat(errorText)}
        </Text>
      ) : null}

      <Pressable
        onLayout={onLayout}
        onPressIn={onPressIn}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.button,
          isConnected && styles.buttonConnectedGlow,
          pressed && styles.buttonPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {fillGeometry != null ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fillDisc,
              {
                left: fillGeometry.x - fillGeometry.r,
                top: fillGeometry.y - fillGeometry.r,
                width: fillGeometry.r * 2,
                height: fillGeometry.r * 2,
                borderRadius: fillGeometry.r,
                transform: [{ scale: fill }],
              },
            ]}
          />
        ) : null}
        <View style={styles.buttonContent} pointerEvents="none">
          <PowerIcon color={palette.terminalGreen} size={18} strokeWidth={2.2} />
          <Text style={styles.buttonLabelGreen} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </View>
        <Animated.View
          style={[styles.buttonContentOverlay, { opacity: darkContentOpacity }]}
          pointerEvents="none"
        >
          <PowerIcon color={palette.onGreenText} size={18} strokeWidth={2.2} />
          <Text style={styles.buttonLabelDark} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </Animated.View>
      </Pressable>

    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: tokens.radiusLg,
    backgroundColor: tokens.glass,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    padding: 18,
    gap: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    color: palette.bodyText,
    fontFamily: monoFont,
    fontWeight: 'bold',
    fontSize: 12,
    letterSpacing: 1.5,
    // Yoga's default flexShrink is 0 — without this, a verbose localized status would
    // squeeze the flex:1 relay line down to a bare ellipsis on narrow screens; sharing
    // the shrink keeps it readable.
    flexShrink: 1,
  },
  // Connected: the relay's name leads the row. It is the only part that gives way on a
  // narrow screen — the flag, badge and clock keep their width.
  sessionRelayText: {
    color: palette.bodyText,
    fontFamily: monoFont,
    fontWeight: 'bold',
    fontSize: 13,
    flexShrink: 1,
  },
  flag: {
    fontSize: 14,
    marginLeft: -4,
  },
  rowFill: {
    flex: 1,
  },
  timerText: {
    color: palette.relayLine,
    fontFamily: monoFont,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  relayText: {
    flex: 1,
    textAlign: 'right',
    color: palette.relayLine,
    fontFamily: monoFont,
    fontSize: 12,
  },
  errorText: {
    color: palette.consoleError,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 17,
  },
  // Outlined base at every stage; the green disc growing inside it is what
  // turns it into the "solid" connected button.
  button: {
    height: 56,
    borderRadius: tokens.radiusMd,
    borderWidth: 1.5,
    borderColor: palette.terminalGreen,
    backgroundColor: 'rgba(101, 245, 138, 0.08)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  buttonConnectedGlow: {
    shadowColor: tokens.glow,
    shadowOpacity: 1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  fillDisc: {
    position: 'absolute',
    backgroundColor: palette.terminalGreen,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  buttonContentOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  buttonLabelGreen: {
    flexShrink: 1,
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  buttonLabelDark: {
    flexShrink: 1,
    color: palette.onGreenText,
    fontFamily: monoFont,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
});
