/**
 * The home screen's control panel, top to bottom: what the connection is doing, where it goes,
 * and the one action to take next.
 *
 *  - Status: "Disconnected" / "Connecting" / "Connected" as the headline, with the session clock
 *    beside it while connected. A second line explains a wait or a failure.
 *  - Location: the current choice (Automatic, a country, or one relay), or the relay in use while
 *    connected. It opens the location list. In the wide layout the list is already on screen with
 *    the choice checked, so `onChangeLocation` is absent and only the connected relay is shown.
 *  - Button: solid green only when connecting is the thing to do. While a connect runs it reads
 *    CANCEL and a green disc grows from the point that was tapped; once connected it turns into a
 *    quiet outline, so the loudest control on the screen is never the one that cuts the tunnel.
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
import type { ConnectionTarget } from '../model/connectionTarget';
import type { ConnectionStatus, NativeVpnState } from '../native/types';
import { monoFont, palette, tokens, type } from '../theme';
import { countryFlag } from './countryFlag';
import { BoltIcon, ChevronRightIcon, GlobeIcon, PowerIcon } from './Icons';
import { RelayClassBadge } from './RelayClassBadge';
import { SessionTimer } from './SessionTimer';
import { StatusDot } from './StatusDot';

/** After this long a connect is probably walking through several relays; say so. */
const SLOW_CONNECT_MS = 12_000;

/** Opacity of the fill while it only shows progress. */
const FILL_TINT = 0.3;

/** The relay a connected session runs through. */
export interface ConnectedRelay {
  name: string | null;
  /** "City, Country"; null when the relay has no known location. */
  location: string | null;
  /** ISO 3166-1 alpha-2 for the flag; null when unknown. */
  countryCode: string | null;
  nodeClass: NativeVpnState['relayClass'];
}

export interface ConnectPanelProps {
  status: ConnectionStatus;
  target: ConnectionTarget;
  /** Null unless connected. */
  connectedRelay: ConnectedRelay | null;
  /** Store stamp of the moment the tunnel entered 'connected'; null while down. */
  connectedAtMs: number | null;
  /** Why the last connect failed, already localized; shown only in the 'failed' state. */
  errorText: string | null;
  /** Relays the directory lists; 0 while it is empty or not loaded. */
  relayCount: number;
  onToggle: () => void;
  /** Opens the location list. Absent where the list is already on screen. */
  onChangeLocation?: () => void;
  /** Drops the chosen location and connects automatically (offered after a failure). */
  onUseAutomatic: () => void;
}

export const ConnectPanel = React.memo(function ConnectPanelComponent({
  status,
  target,
  connectedRelay,
  connectedAtMs,
  errorText,
  relayCount,
  onToggle,
  onChangeLocation,
  onUseAutomatic,
}: ConnectPanelProps): React.JSX.Element {
  const s = useStrings();
  const failed = status === 'failed';

  return (
    <View style={styles.panel}>
      <View>
        <View style={styles.statusRow}>
          <StatusDot status={status} />
          <Text
            style={[styles.headline, failed && styles.headlineFailed]}
            numberOfLines={1}
            accessibilityLiveRegion="polite"
          >
            {failed ? s.connectFailedTitle : statusLabel(s, status)}
          </Text>
          {status === 'connected' && connectedAtMs != null ? (
            <SessionTimer connectedAtMs={connectedAtMs} style={styles.timer} />
          ) : null}
        </View>
        {status === 'connecting' || status === 'preparing' ? <ConnectingHint /> : null}
        {failed && errorText != null && errorText.length > 0 ? (
          <Text style={[styles.detail, styles.errorText]} numberOfLines={4} accessibilityRole="alert">
            {errorText}
          </Text>
        ) : null}
      </View>

      {onChangeLocation != null || connectedRelay != null ? (
        <LocationRow
          target={target}
          connectedRelay={connectedRelay}
          relayCount={relayCount}
          onPress={onChangeLocation}
        />
      ) : null}

      <ConnectButton status={status} onPress={onToggle} />

      {failed && target.kind !== 'auto' ? (
        <Pressable
          onPress={onUseAutomatic}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <BoltIcon color={palette.terminalGreen} size={18} />
          <Text style={styles.secondaryLabel}>{s.locationUseAutomatic}</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

/** Mounted for as long as one connect attempt runs, so its timer measures that attempt. */
function ConnectingHint(): React.JSX.Element {
  const s = useStrings();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_CONNECT_MS);
    return () => clearTimeout(timer);
  }, []);
  return <Text style={styles.detail}>{slow ? s.connectingSlowHint : s.connectingHint}</Text>;
}

interface LocationText {
  countryCode: string | null;
  title: string;
  subtitle: string | null;
  /** The subtitle is a relay name, which is set in the mono face everywhere. */
  subtitleIsRelay?: boolean;
}

function locationText(
  s: Strings,
  target: ConnectionTarget,
  connected: ConnectedRelay | null,
  relayCount: number,
): LocationText {
  if (connected != null && (connected.location ?? connected.name) != null) {
    return connected.location != null
      ? {
          countryCode: connected.countryCode,
          title: connected.location,
          subtitle: connected.name,
          subtitleIsRelay: true,
        }
      : { countryCode: connected.countryCode, title: connected.name!, subtitle: null };
  }
  switch (target.kind) {
    case 'auto':
      return {
        countryCode: null,
        title: s.locationAutomatic,
        subtitle: relayCount > 0 ? s.mapRelaysOnline(relayCount) : s.locationAutomaticHint,
      };
    case 'country':
      return {
        countryCode: target.countryCode,
        title: target.countryName,
        subtitle: s.locationAnyRelay,
      };
    case 'relay':
      return {
        countryCode: target.countryCode,
        title: target.location,
        subtitle: target.relayName,
        subtitleIsRelay: true,
      };
  }
}

function LocationRow({
  target,
  connectedRelay,
  relayCount,
  onPress,
}: {
  target: ConnectionTarget;
  connectedRelay: ConnectedRelay | null;
  relayCount: number;
  onPress?: () => void;
}): React.JSX.Element {
  const s = useStrings();
  const { countryCode, title, subtitle, subtitleIsRelay } = locationText(
    s,
    target,
    connectedRelay,
    relayCount,
  );

  const inner = (
    <>
      <View style={styles.locationIcon}>
        {countryCode != null ? (
          <Text style={styles.flag}>{countryFlag(countryCode)}</Text>
        ) : connectedRelay != null ? (
          <GlobeIcon color={palette.terminalGreen} />
        ) : (
          <BoltIcon color={palette.terminalGreen} />
        )}
      </View>
      <View style={styles.locationText}>
        <Text style={styles.locationTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle != null ? (
          <View style={styles.locationDetailRow}>
            <Text
              style={[styles.locationDetail, subtitleIsRelay && styles.relayName]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
            {connectedRelay?.nodeClass != null ? (
              <RelayClassBadge nodeClass={connectedRelay.nodeClass} />
            ) : null}
          </View>
        ) : null}
      </View>
      {onPress != null ? <ChevronRightIcon color={palette.dimText} size={20} /> : null}
    </>
  );

  if (onPress == null) {
    return <View style={styles.location}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.location, pressed && styles.locationPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${s.locationChange}: ${[title, subtitle].filter(Boolean).join(', ')}`}
    >
      {inner}
    </Pressable>
  );
}

function buttonLabel(s: Strings, status: ConnectionStatus): string {
  switch (status) {
    case 'connected':
      return s.actionDisconnect;
    case 'preparing':
    case 'connecting':
      return s.actionCancel;
    case 'disconnecting':
      return statusLabel(s, status);
    case 'disconnected':
    case 'failed':
      return s.actionConnect;
  }
}

/** Origin and radius of the fill disc; the radius always reaches the farthest corner. */
interface FillGeometry {
  x: number;
  y: number;
  r: number;
}

/**
 * The fill is one green disc clipped by the button. Opaque and full size it is the solid button;
 * as a tint it grows behind CANCEL while a connect runs, so the label stays readable at every
 * size. The label is drawn twice, green and dark, and crossfaded with the disc's opacity.
 * Everything runs on the native driver.
 */
function ConnectButton({
  status,
  onPress,
}: {
  status: ConnectionStatus;
  onPress: () => void;
}): React.JSX.Element {
  const s = useStrings();
  const isIdle = status === 'disconnected' || status === 'failed';
  const isConnecting = status === 'preparing' || status === 'connecting';

  const sizeRef = useRef({ w: 0, h: 0 });
  const [geometry, setGeometry] = useState<FillGeometry | null>(null);
  const scale = useRef(new Animated.Value(isIdle ? 1 : 0)).current;
  const opacity = useRef(new Animated.Value(isIdle ? 1 : 0)).current;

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
      if (sizeRef.current.w === width && sizeRef.current.h === height) {
        return;
      }
      sizeRef.current = { w: width, h: height };
      // First layout: centered. Later ones (window resize): same anchor, wider reach.
      setGeometry(current => geometryFor(current?.x ?? width / 2, current?.y ?? height / 2));
    },
    [geometryFor],
  );

  const onPressIn = useCallback(
    (event: GestureResponderEvent) => {
      // Never move a disc that is growing: a cancel tap would make it jump.
      if (isIdle) {
        setGeometry(geometryFor(event.nativeEvent.locationX, event.nativeEvent.locationY));
      }
    },
    [isIdle, geometryFor],
  );

  useEffect(() => {
    const to = (value: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.quad)) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });
    let animation: Animated.CompositeAnimation;
    if (isConnecting) {
      // Collapse into the tap point, then creep towards "almost there" while the tunnel is set up.
      animation = Animated.parallel([
        to(opacity, FILL_TINT, 160),
        Animated.sequence([to(scale, 0, 220), to(scale, 0.85, 9000, Easing.out(Easing.cubic))]),
      ]);
    } else if (status === 'connected') {
      // Complete the fill, then let it go: the outline that stays is the disconnect button.
      animation = Animated.sequence([to(scale, 1, 420), to(opacity, 0, 500)]);
    } else if (status === 'disconnecting') {
      animation = to(opacity, 0, 200);
    } else {
      animation = Animated.parallel([to(scale, 1, 280), to(opacity, 1, 280)]);
    }
    animation.start();
    return () => animation.stop();
  }, [status, isConnecting, scale, opacity]);

  const label = buttonLabel(s, status);
  const darkLabelOpacity = opacity.interpolate({
    inputRange: [FILL_TINT, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <Pressable
      onLayout={onLayout}
      onPressIn={onPressIn}
      onPress={onPress}
      disabled={status === 'disconnecting'}
      style={({ pressed }) => [
        styles.button,
        !isIdle && styles.buttonQuiet,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {geometry != null ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fillDisc,
            {
              left: geometry.x - geometry.r,
              top: geometry.y - geometry.r,
              width: geometry.r * 2,
              height: geometry.r * 2,
              borderRadius: geometry.r,
              opacity,
              transform: [{ scale }],
            },
          ]}
        />
      ) : null}
      <View style={styles.buttonContent} pointerEvents="none">
        <PowerIcon color={palette.terminalGreen} size={20} strokeWidth={2.2} />
        <Text style={[styles.buttonLabel, styles.buttonLabelGreen]}>{label}</Text>
      </View>
      <Animated.View
        style={[styles.buttonContent, styles.buttonContentOverlay, { opacity: darkLabelOpacity }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <PowerIcon color={palette.onGreenText} size={20} strokeWidth={2.2} />
        <Text style={[styles.buttonLabel, styles.buttonLabelDark]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: tokens.radiusLg,
    backgroundColor: tokens.glass,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    padding: 16,
    gap: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headline: {
    ...type.headline,
    flex: 1,
  },
  headlineFailed: {
    color: palette.consoleError,
  },
  timer: {
    color: palette.relayLine,
    fontFamily: monoFont,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  // Lines up with the headline, past the status dot.
  detail: {
    ...type.rowDetail,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    marginLeft: 26,
  },
  errorText: {
    color: palette.bodyText,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: tokens.radiusMd,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
    backgroundColor: palette.fabBackground,
  },
  locationPressed: {
    borderColor: palette.terminalGreen,
  },
  locationIcon: {
    width: 28,
    alignItems: 'center',
  },
  flag: {
    fontSize: 24,
  },
  locationText: {
    flex: 1,
    gap: 2,
  },
  locationTitle: {
    ...type.rowTitle,
    fontWeight: '600',
  },
  locationDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationDetail: {
    ...type.rowDetail,
    flexShrink: 1,
  },
  relayName: {
    fontFamily: monoFont,
  },
  button: {
    height: 56,
    borderRadius: tokens.radiusMd,
    // Transparent while solid: a green border shows a seam against the fill on Android. Keep the
    // width constant, though: Android stops drawing the button when its border goes away.
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  buttonQuiet: {
    borderColor: palette.borderDim,
    backgroundColor: tokens.accentFill,
  },
  pressed: {
    opacity: 0.8,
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
  },
  buttonContentOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  buttonLabel: type.button,
  buttonLabelGreen: {
    color: palette.terminalGreen,
  },
  buttonLabelDark: {
    color: palette.onGreenText,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
  },
  secondaryLabel: {
    color: palette.terminalGreen,
    fontSize: 15,
    fontWeight: '600',
  },
});
