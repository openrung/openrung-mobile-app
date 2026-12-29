/**
 * OpenRung mobile app root. Three bottom tabs (Home / Settings / About us)
 * over a plain state machine — no nav library. Tabs swap instantly; pushed
 * screens fade in.
 *
 * iOS renders the tabs through the system TabView (NativeTabs), so the bar is
 * the real native one — Liquid Glass on iOS 26+ — and the native tab
 * controller keeps the home map mounted across switches. Android keeps the
 * custom JS TabBar: the home screen (full-screen map) stays mounted
 * underneath the other tabs so the MapLibre view keeps its camera/tiles, and
 * Settings/About render as opaque overlays above it.
 *
 * On every platform, deep screens (locations, language, split tunneling, debug
 * console, donate, licenses, license full text) push over everything including
 * the tab bar, with hardware back (Escape in the desktop client) mapped exactly
 * like their in-header back arrows: LICENSE_TEXT -> LICENSES, every other one ->
 * the tab it was opened from, any tab -> HOME, HOME -> system default (exit).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  NativeModules,
  Platform,
  StatusBar,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { HomeInView } from './src/components/DonateButton';
import { NativeTabs } from './src/components/NativeTabs';
import { TabBar, type AppTab } from './src/components/TabBar';
import { LanguageProvider, layoutDirection, useLanguage } from './src/i18n';
import { subscribeBackPress } from './src/native/backPress';
import { canDonateWithApplePay } from './src/native/OpenRungDonation';
import { AboutScreen } from './src/screens/AboutScreen';
import { DebugScreen } from './src/screens/DebugScreen';
import { DonateScreen, isDonationRunning, openEveryOrg } from './src/screens/DonateScreen';
import { LanguageScreen } from './src/screens/LanguageScreen';
import { LicenseTextScreen } from './src/screens/LicenseTextScreen';
import { LicensesScreen } from './src/screens/LicensesScreen';
import { LocationsScreen } from './src/screens/LocationsScreen';
import { MainScreen } from './src/screens/MainScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SplitTunnelingScreen } from './src/screens/SplitTunnelingScreen';
import { UpdateRequiredScreen } from './src/screens/UpdateRequiredScreen';
import {
  initializeSplitTunnel,
  refreshSplitTunnelRegion,
  useAppSelector,
} from './src/state/store';
import { startUpdateCheck } from './src/state/updateCheck';
import { palette } from './src/theme';

/** Screens pushed over the tabs (each has its own back arrow). */
type SubRoute =
  | 'LOCATIONS'
  | 'LANGUAGE'
  | 'SPLIT_TUNNELING'
  | 'DEBUG'
  | 'DONATE'
  | 'LICENSES'
  | 'LICENSE_TEXT'
  | null;

function App(): React.JSX.Element {
  // Kick off the fail-open update check (hydrate + throttled fetch + foreground re-checks).
  useEffect(() => startUpdateCheck(), []);

  // Publish this session's split-tunnel default at launch (not only when the sub-screen mounts):
  // selections are session-scoped, so native may still be routing the PREVIOUS session's choice
  // until this push lands, and the Settings row must describe what native actually applies —
  // misreporting the leak surface is not acceptable in a censorship-circumvention app.
  useEffect(() => {
    // initializeSplitTunnel is best-effort and never rejects.
    initializeSplitTunnel();
    // The launch default already reflects the device region, but this JS process routinely
    // outlives a flight: suspended in Shanghai, resumed in Berlin with the same module state.
    // Re-check on every foreground so an automatically chosen preset cannot stay behind and keep
    // a whole country's domains on the direct path. Synchronous, and a no-op unless the device
    // actually moved.
    const subscription = AppState.addEventListener('change', status => {
      if (status === 'active') {
        refreshSplitTunnelRegion();
      }
    });
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <AppRoutes />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

function AppRoutes(): React.JSX.Element {
  const [tab, setTab] = useState<AppTab>('home');
  const [subRoute, setSubRoute] = useState<SubRoute>(null);
  /** The country LOCATIONS opens on: the tapped map marker's, or null for the top of the list. */
  const [locationsCountry, setLocationsCountry] = useState<string | null>(null);
  // Selector, not the whole store: AppRoutes sits above every screen, so re-rendering it on
  // each native event (log lines during connect) would cascade through the entire tree.
  const update = useAppSelector(current => current.update);
  const { languageTag } = useLanguage();

  const goBack = useCallback((): boolean => {
    if (subRoute === 'LICENSE_TEXT') {
      setSubRoute('LICENSES');
      return true;
    }
    if (subRoute != null) {
      setSubRoute(null);
      return true;
    }
    if (tab !== 'home') {
      setTab('home');
      return true;
    }
    return false; // system default on home: exit
  }, [subRoute, tab]);

  // Only accept a trial bundle after the main routes have mounted.
  useEffect(() => {
    NativeModules.OpenRungUI?.markHealthy();
  }, []);
  useEffect(() => subscribeBackPress(goBack), [goBack]);

  const onSelectTab = useCallback((next: AppTab) => {
    setSubRoute(null);
    setTab(next);
  }, []);

  const onOpenLocations = useCallback((countryCode: string | null) => {
    setLocationsCountry(countryCode);
    setSubRoute('LOCATIONS');
  }, []);
  /** Every Donate button: the donate screen where Apple Pay can be used, Every.org elsewhere. */
  const onDonate = useCallback(async () => {
    // A running donation comes first: on Every.org it could be given a second time.
    if (isDonationRunning() || (await canDonateWithApplePay())) {
      setSubRoute('DONATE');
    } else {
      openEveryOrg();
    }
  }, []);
  const closeSubRoute = useCallback(() => setSubRoute(null), []);

  let subScreen: React.JSX.Element | null = null;
  switch (subRoute) {
    case 'LOCATIONS':
      subScreen = <LocationsScreen countryCode={locationsCountry} onBack={closeSubRoute} />;
      break;
    case 'LANGUAGE':
      subScreen = <LanguageScreen onBack={closeSubRoute} />;
      break;
    case 'DEBUG':
      subScreen = <DebugScreen onBack={closeSubRoute} />;
      break;
    case 'SPLIT_TUNNELING':
      subScreen = <SplitTunnelingScreen onBack={closeSubRoute} />;
      break;
    case 'DONATE':
      subScreen = <DonateScreen onBack={closeSubRoute} />;
      break;
    case 'LICENSES':
      subScreen = (
        <LicensesScreen
          onBack={closeSubRoute}
          onOpenFullText={() => setSubRoute('LICENSE_TEXT')}
        />
      );
      break;
    case 'LICENSE_TEXT':
      subScreen = <LicenseTextScreen onBack={() => setSubRoute('LICENSES')} />;
      break;
    default:
      break;
  }

  const renderTab = useCallback(
    (scene: AppTab): React.JSX.Element => {
      switch (scene) {
        case 'home':
          return <MainScreen onOpenLocations={onOpenLocations} onDonate={onDonate} />;
        case 'settings':
          return (
            <SettingsScreen
              onOpenDebug={() => setSubRoute('DEBUG')}
              onOpenLanguage={() => setSubRoute('LANGUAGE')}
              onOpenSplitTunneling={() => setSubRoute('SPLIT_TUNNELING')}
            />
          );
        case 'about':
          return (
            <AboutScreen
              onDonate={onDonate}
              onOpenLicenses={() => setSubRoute('LICENSES')}
            />
          );
      }
    },
    [onOpenLocations, onDonate],
  );
  const renderScene = useCallback(
    (scene: AppTab): React.JSX.Element => <View style={styles.scene}>{renderTab(scene)}</View>,
    [renderTab],
  );

  const blocked = update.tier === 'blocked';
  const tabsCovered = blocked || subScreen != null;
  const homeCovered = tabsCovered || tab !== 'home';

  return (
    // React Native takes the direction from the phone's language on iOS; the one chosen in the app
    // decides here.
    <View
      style={[styles.root, Platform.OS === 'ios' && { direction: layoutDirection(languageTag) }]}
    >
      <HomeInView value={!homeCovered}>
        {Platform.OS === 'ios' ? (
          // The screens over it are accessibility-modal, which is all iOS needs to skip the tabs.
          <NativeTabs active={tab} onSelect={onSelectTab} renderScene={renderScene} />
        ) : (
          <>
            {/* Home stays mounted so the map keeps its camera and loaded tiles. */}
            <View style={styles.layer} {...coveredProps(homeCovered)}>
              {renderTab('home')}
            </View>
            <View style={styles.layer} pointerEvents="box-none" {...coveredProps(tabsCovered)}>
              {tab !== 'home' ? <View style={styles.overlay}>{renderTab(tab)}</View> : null}
              <TabBar active={tab} onSelect={onSelectTab} />
            </View>
          </>
        )}
      </HomeInView>
      {subScreen != null ? (
        <PushedScreen key={subRoute} covered={blocked}>
          {subScreen}
        </PushedScreen>
      ) : null}
      {blocked ? (
        // Verified-manifest kill switch: covers everything including the tab bar. Hardware back
        // keeps its normal behaviour underneath (worst case it exits the app — that's not a
        // bypass); "Continue anyway" on the screen is the sanctioned way past it.
        <PushedScreen>
          <UpdateRequiredScreen />
        </PushedScreen>
      ) : null}
    </View>
  );
}

/**
 * What a screen needs while another one covers it. It stays mounted, so without this the keyboard
 * (`inert`, web only) and screen readers would still reach its buttons, Disconnect among them.
 */
function coveredProps(covered: boolean): ViewProps {
  if (!covered) {
    return {};
  }
  return Platform.OS === 'web'
    ? ({ inert: true } as ViewProps)
    : { importantForAccessibility: 'no-hide-descendants' };
}

/** The desktop client's focused element; null on mobile, where the system moves the focus. */
function focusedElement(): { focus: () => void } | null {
  const { document } = globalThis as { document?: { activeElement: { focus: () => void } | null } };
  return Platform.OS === 'web' ? document?.activeElement ?? null : null;
}

/**
 * A screen over everything before it. It fades in quickly, so the jump away from the map is not a
 * flash. On desktop it takes the keyboard focus, and hands it back when it closes.
 */
function PushedScreen({
  covered = false,
  children,
}: {
  covered?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const screen = useRef<View>(null);
  // Read while rendering: committing this screen makes the one below inert, which drops its focus.
  const [opener] = useState(focusedElement);
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }
    screen.current?.focus();
    return () => opener?.focus();
  }, [opener]);

  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: 140,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity]);
  return (
    <Animated.View
      ref={screen}
      style={[styles.overlay, { opacity }]}
      tabIndex={-1}
      accessibilityViewIsModal
      {...coveredProps(covered)}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  scene: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.screen,
  },
});

export default App;
