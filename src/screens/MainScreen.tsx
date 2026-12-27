/**
 * Home screen: the relay map with the connect panel on it. The map fills the viewport, running
 * underneath the tab bar, and stays pannable; an edge vignette dissolves it into the background so
 * the header and the panel stay legible.
 *
 * Choosing where to connect happens in the location list. The panel's location row and the map
 * markers both open it (a marker opens its own country), so nothing on the map connects or
 * switches relays by itself: panning with a stray tap must not move a live tunnel. On a phone the
 * list is a screen of its own; in the wide layout it is docked under the panel.
 *
 * All overlay containers use pointerEvents="box-none" so map gestures pass through everywhere
 * except the actual controls.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

import { ConnectPanel, type ConnectedRelay } from '../components/ConnectPanel';
import { DonateButton } from '../components/DonateButton';
import { EdgeFade } from '../components/EdgeFade';
import { ExitNodeMap } from '../components/ExitNodeMap';
import { LocationList, type CountryFocus } from '../components/LocationList';
import { MapStatusChip } from '../components/MapStatusChip';
import { Text } from '../components/Text';
import { UpdateBanner } from '../components/UpdateBanner';
import { nativeErrorText, resolveLanguage, useLanguage, useStrings } from '../i18n';
import { homeSidePanelWidth, layout, useTabSceneInsets, useWideLayout } from '../layout';
import { AUTO_TARGET } from '../model/connectionTarget';
import { connectedRelayLngLat, sessionRecent } from '../model/exitNode';
import { pickLocalizedText } from '../model/updateStatus';
import { refreshDirectory, useAppSelector, type AppState } from '../state/store';
import { dismissUpdateBanner, dismissUpdateNotice, openAppUpdate } from '../state/updateCheck';
import { useVpnActions } from '../state/useVpnState';
import { monoFont, palette, tokens, type } from '../theme';

/** Terminal-prompt wordmark: "OpenRung" + blinking block cursor. */
function Wordmark(): React.JSX.Element {
  const s = useStrings();
  const blink = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(560),
        Animated.timing(blink, { toValue: 0, duration: 60, useNativeDriver: true }),
        Animated.delay(560),
        Animated.timing(blink, { toValue: 1, duration: 60, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);

  return (
    <View style={styles.wordmarkRow}>
      {/* A logo: it stops growing where it would push the Donate button off a narrow phone. */}
      <Text style={styles.wordmark} maxFontSizeMultiplier={1.4}>
        {s.appName}
      </Text>
      <Animated.Text
        style={[styles.cursor, { opacity: blink }]}
        maxFontSizeMultiplier={1.4}
      >
        ▍
      </Animated.Text>
    </View>
  );
}

/**
 * Everything the home screen renders EXCEPT `native.logLines`: log lines change far more often
 * than anything here (each one used to re-render the whole map tree), and only the Debug screen
 * shows them. `useAppSelector`'s shallow comparison skips those events entirely.
 */
function selectMainScreenState(current: AppState) {
  return {
    status: current.native.status,
    relayLabel: current.native.relayLabel,
    relayName: current.native.relayName,
    relayClass: current.native.relayClass,
    lastError: current.native.lastError,
    lastErrorCode: current.native.lastErrorCode,
    recents: current.native.recents,
    directoryStatus: current.directoryStatus,
    directoryClockSkew: current.directoryClockSkew,
    availableRegions: current.availableRegions,
    connectionTarget: current.connectionTarget,
    connectedAtMs: current.connectedAtMs,
    update: current.update,
  };
}

export interface MainScreenProps {
  /** Opens the location list, on one country when a map marker was tapped. */
  onOpenLocations: (countryCode: string | null) => void;
  onDonate: () => void;
}

export function MainScreen({ onOpenLocations, onDonate }: MainScreenProps): React.JSX.Element {
  const insets = useTabSceneInsets();
  const wide = useWideLayout();
  const frame = useSafeAreaFrame();
  const s = useStrings();
  const { languageTag } = useLanguage();
  const { connectTo, disconnect } = useVpnActions();
  const {
    status,
    relayLabel,
    relayName,
    relayClass,
    lastError,
    lastErrorCode,
    recents,
    directoryStatus,
    directoryClockSkew,
    availableRegions,
    connectionTarget,
    connectedAtMs,
    update,
  } = useAppSelector(selectMainScreenState);
  const isConnected = status === 'connected';
  // The flag, the map marker and the camera all come from the recents entry of this session.
  const connectedRecent = isConnected ? sessionRecent(relayName, relayLabel, recents) : null;
  const connectedLngLat = useMemo(
    () => connectedRelayLngLat(connectedRecent, availableRegions),
    [connectedRecent, availableRegions],
  );
  const connectedCountryCode = connectedRecent?.countryCode ?? null;
  const connectedRelay = useMemo<ConnectedRelay | null>(
    () =>
      isConnected
        ? {
            name: relayName,
            location: relayLabel,
            countryCode: connectedCountryCode,
            nodeClass: relayClass,
          }
        : null,
    [isConnected, relayName, relayLabel, connectedCountryCode, relayClass],
  );
  const locale = resolveLanguage(languageTag);

  // Populate the map and the location list when the home screen is shown (no-op once loaded).
  useEffect(() => {
    refreshDirectory();
  }, []);

  const onToggle = useCallback(() => {
    if (status === 'disconnected' || status === 'failed') {
      connectTo(connectionTarget);
    } else {
      disconnect();
    }
  }, [status, connectionTarget, connectTo, disconnect]);

  const onUseAutomatic = useCallback(() => connectTo(AUTO_TARGET), [connectTo]);

  const onRefreshDirectory = useCallback(() => {
    refreshDirectory(true);
  }, []);

  const [listFocus, setListFocus] = useState<CountryFocus | null>(null);
  const onRegionPress = useCallback(
    (countryCode: string) => {
      if (wide) {
        setListFocus({ countryCode });
      } else {
        onOpenLocations(countryCode);
      }
    },
    [wide, onOpenLocations],
  );
  const onChangeLocation = useCallback(() => onOpenLocations(null), [onOpenLocations]);

  const relayCount = useMemo(
    () => availableRegions.reduce((sum, region) => sum + region.nodeCount, 0),
    [availableRegions],
  );

  const notice = update.notice;
  const onOpenNoticeUrl = useCallback(() => {
    if (notice?.url != null) {
      Linking.openURL(notice.url).catch(() => {
        // Best-effort.
      });
    }
  }, [notice]);

  const header = (
    <>
      <View style={styles.header} pointerEvents="box-none">
        <Wordmark />
        <DonateButton onPress={onDonate} />
      </View>
      <Text style={styles.slogan}>{s.homeSlogan}</Text>
      {/* On its own line: a narrow phone has no room for it beside the wordmark. */}
      <MapStatusChip
        directoryStatus={directoryStatus}
        relayCount={relayCount}
        onRetry={onRefreshDirectory}
        style={styles.headerChip}
      />
    </>
  );

  const banner = directoryClockSkew ? (
    // Nothing works until the clock is fixed, so this outranks the update and notice cards.
    <UpdateBanner
      level="warn"
      title={s.clockWarningTitle}
      body={s.clockWarningBody}
      dismissLabel={s.clockWarningRetry}
      onDismiss={onRefreshDirectory}
    />
  ) : update.tier === 'notify' && update.latestVersion != null ? (
    <UpdateBanner
      title={s.updateBannerTitle}
      body={s.updateBannerBody(update.latestVersion)}
      primaryLabel={s.updateActionNow}
      onPrimary={openAppUpdate}
      dismissLabel={s.updateActionLater}
      onDismiss={dismissUpdateBanner}
    />
  ) : notice != null ? (
    // Broadcast notice (verified manifests only; one card at a time — the update banner
    // outranks it, and the notice returns once the banner is dismissed or acted on).
    <UpdateBanner
      level={notice.level}
      title={pickLocalizedText(notice.title, locale)}
      body={pickLocalizedText(notice.body, locale)}
      primaryLabel={notice.url != null ? s.noticeLearnMore : undefined}
      onPrimary={notice.url != null ? onOpenNoticeUrl : undefined}
      dismissLabel={s.noticeDismiss}
      onDismiss={() => dismissUpdateNotice(notice.id)}
    />
  ) : null;

  // As tall as its content, so the map around it stays pannable; it shrinks and scrolls only when
  // a small window or large text leaves less room than that.
  const controls = (
    <ScrollView
      style={[styles.controls, layout.column]}
      contentContainerStyle={styles.controlsContent}
      alwaysBounceVertical={false}
      overScrollMode="never"
    >
      {banner}
      <ConnectPanel
        status={status}
        target={connectionTarget}
        connectedRelay={connectedRelay}
        connectedAtMs={connectedAtMs}
        errorText={nativeErrorText(s, lastError, lastErrorCode)}
        relayCount={relayCount}
        onToggle={onToggle}
        onChangeLocation={wide ? undefined : onChangeLocation}
        onUseAutomatic={onUseAutomatic}
      />
    </ScrollView>
  );

  const map = (
    <ExitNodeMap
      regions={availableRegions}
      onRegionPress={onRegionPress}
      connectedLngLat={connectedLngLat}
    />
  );

  if (wide) {
    // Wide windows: the panel and the location list dock at the side and the map fills the rest.
    const panelWidth = homeSidePanelWidth(frame.width);
    return (
      <View style={styles.root}>
        <View style={[styles.mapArea, { left: insets.left + panelWidth }]}>
          {map}
          <EdgeFade />
        </View>
        <View
          style={[
            styles.sidePanel,
            {
              left: insets.left,
              width: panelWidth,
              paddingTop: insets.top + 24,
            },
          ]}
        >
          {header}
          {controls}
          <LocationList
            regions={availableRegions}
            directoryStatus={directoryStatus}
            recents={recents}
            target={connectionTarget}
            onSelect={connectTo}
            onRefresh={onRefreshDirectory}
            focus={listFocus}
            style={styles.sidePanelList}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>{map}</View>
      <EdgeFade />

      <View
        style={[
          styles.overlay,
          {
            // Insets include the tab bar (bottom, or a side rail on iPhone Duo / landscape).
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 14,
            paddingLeft: insets.left + tokens.edge,
            paddingRight: insets.right + tokens.edge,
          },
        ]}
        pointerEvents="box-none"
      >
        {header}
        <View style={styles.spacer} pointerEvents="none" />
        {controls}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  mapArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
  },
  sidePanel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    paddingHorizontal: 24,
    backgroundColor: palette.screen,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: tokens.glassBorder,
  },
  controls: {
    flexGrow: 0,
    flexShrink: 1,
    marginTop: 14,
  },
  controlsContent: {
    gap: 12,
  },
  sidePanelList: {
    flex: 1,
    // Keeps a few rows in reach when the controls above it have to scroll.
    minHeight: 150,
    marginTop: 12,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerChip: {
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontWeight: 'bold',
    fontSize: 26,
    letterSpacing: 0.5,
    textShadowColor: tokens.glowSoft,
    textShadowRadius: 12,
  },
  cursor: {
    color: palette.terminalGreen,
    fontFamily: monoFont,
    fontSize: 24,
    marginStart: 2,
  },
  // Spans the screen under the header row: the longer translations need the whole width,
  // and wrap onto a second line where even that is not enough.
  slogan: {
    ...type.rowDetail,
    marginTop: 6,
    lineHeight: 19,
  },
  spacer: {
    flex: 1,
  },
});
