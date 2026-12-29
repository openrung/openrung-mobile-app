/**
 * Template render test for the OpenRung RN shell.
 *
 * Native-backed libraries are mocked:
 *  - @maplibre/maplibre-react-native: plain View stand-ins (no native map).
 *  - react-native-svg: the mock the library ships (icons, edge vignette).
 *  - @react-native-async-storage/async-storage: in-memory store.
 *  - react-native-safe-area-context: zero-inset provider/hook.
 * The OpenRungVpn native module is absent under Jest, so src/native falls
 * back to its scripted mock automatically.
 *
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, Linking, Platform, StyleSheet, Text } from 'react-native';

jest.mock('@maplibre/maplibre-react-native', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const stub = (name: string) => {
    const Stub = ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactActual.createElement(View, props, children);
    Stub.displayName = name;
    return Stub;
  };
  return {
    Map: stub('MapLibreMap'),
    Camera: stub('MapLibreCamera'),
    GeoJSONSource: stub('MapLibreGeoJSONSource'),
    Layer: stub('MapLibreLayer'),
    Marker: stub('MapLibreMarker'),
  };
});

jest.mock('react-native-svg', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const stub = (name: string) => {
    const Stub = ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactActual.createElement(View, props, children);
    Stub.displayName = name;
    return Stub;
  };
  const Svg = stub('Svg');
  return {
    __esModule: true,
    default: Svg,
    Svg,
    Circle: stub('SvgCircle'),
    Line: stub('SvgLine'),
    Path: stub('SvgPath'),
    Rect: stub('SvgRect'),
    Defs: stub('SvgDefs'),
    Stop: stub('SvgStop'),
    LinearGradient: stub('SvgLinearGradient'),
    RadialGradient: stub('SvgRadialGradient'),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  const instance = {
    getItem: jest.fn(async (key: string) => store.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
    getAllKeys: jest.fn(async () => Array.from(store.keys())),
    multiGet: jest.fn(async (keys: string[]) =>
      keys.map(key => [key, store.get(key) ?? null]),
    ),
    multiSet: jest.fn(async (pairs: [string, string][]) => {
      pairs.forEach(([key, value]) => store.set(key, value));
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach(key => store.delete(key));
    }),
    // async-storage v3 "next" API aliases.
    getMany: jest.fn(async (keys: string[]) =>
      Object.fromEntries(keys.map(key => [key, store.get(key) ?? null])),
    ),
    setMany: jest.fn(async (entries: Record<string, string>) => {
      Object.entries(entries).forEach(([key, value]) => store.set(key, value));
    }),
    removeMany: jest.fn(async (keys: string[]) => {
      keys.forEach(key => store.delete(key));
    }),
  };
  return {
    __esModule: true,
    default: instance,
    createAsyncStorage: () => instance,
  };
});

jest.mock('react-native-safe-area-context', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 320, height: 640 };
  return {
    SafeAreaProvider: ({ children }: { children?: React.ReactNode }) =>
      ReactActual.createElement(View, null, children),
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      ReactActual.createElement(View, null, children),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

// Stand-in for the native TabView: renders the active route's scene like the
// real tab controller would (Jest runs as Platform.OS === 'ios').
jest.mock('react-native-bottom-tabs', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const TabView = ({
    navigationState,
    renderScene,
  }: {
    navigationState: { index: number; routes: { key: string }[] };
    renderScene: (props: { route: { key: string }; jumpTo: (key: string) => void }) => React.ReactNode;
  }) =>
    ReactActual.createElement(
      View,
      null,
      renderScene({ route: navigationState.routes[navigationState.index], jumpTo: () => {} }),
    );
  return { __esModule: true, default: TabView };
});

// Broker operations are a mandatory native seam in production. App rendering does not need a
// broker result, so reject deterministically instead of depending on a native binary or network.
jest.mock('../src/native/OpenRungBroker', () => {
  const actual = jest.requireActual('../src/native/OpenRungBroker');
  const unavailable = () =>
    Promise.reject(new actual.OpenRungBrokerError('unavailable', 'native test host'));
  return {
    ...actual,
    firstReachable: jest.fn(unavailable),
    fetchManifestCandidate: jest.fn(unavailable),
  };
});

const mockCanDonateWithApplePay = jest.fn(async () => false);
const mockDonateWithApplePay = jest.fn<Promise<DonationOutcome>, []>();
jest.mock('../src/native/OpenRungDonation', () => ({
  canDonateWithApplePay: () => mockCanDonateWithApplePay(),
  donateWithApplePay: () => mockDonateWithApplePay(),
}));

import App from '../App';
import { ApplePayDonateButton } from '../src/components/ApplePayDonateButton';
import { layoutDirection } from '../src/i18n';
import type { DonationOutcome } from '../src/native/OpenRungDonation';
import { AboutScreen } from '../src/screens/AboutScreen';
import { DonateScreen } from '../src/screens/DonateScreen';
import { setLanguageTag } from '../src/state/store';

// GitHub's redirecting release asset is the sole manifest path intentionally left on JS fetch.
// Reject it fast so all mount-time background work settles without touching the network.
beforeAll(() => {
  (globalThis as { fetch?: unknown }).fetch = jest.fn(async () => {
    throw new Error('network disabled in tests');
  });
});

test('renders correctly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  try {
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    // Let the native state seed, directory rejection, language hydration, and sequential
    // manifest candidates settle inside act. There is no discovery stagger anymore.
    await ReactTestRenderer.act(async () => {
      for (let i = 0; i < 8; i++) {
        await Promise.resolve();
      }
    });
  } finally {
    // Unmount so component timers cannot schedule updates after the test ends.
    await ReactTestRenderer.act(async () => {
      tree?.unmount();
    });
  }
});

describe('screens under another screen', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Platform.OS = originalOS;
  });

  type Node = ReactTestRenderer.ReactTestInstance;
  const labelled = (tree: ReactTestRenderer.ReactTestRenderer, label: string): Node =>
    tree.root.findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        String(node.props.accessibilityLabel).startsWith(label),
    )[0];
  const isCovered = (node: Node | null): boolean =>
    node != null &&
    (node.props.inert === true ||
      node.props.importantForAccessibility === 'no-hide-descendants' ||
      isCovered(node.parent));

  test.each(['web', 'android'] as const)('cannot be operated on %s', async os => {
    Platform.OS = os;
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    const press = (label: string) =>
      ReactTestRenderer.act(async () => labelled(tree, label).props.onPress());

    expect(isCovered(labelled(tree, 'CONNECT'))).toBe(false);
    await press('Change location');
    expect(isCovered(labelled(tree, 'CONNECT'))).toBe(true);
    expect(isCovered(labelled(tree, 'Settings'))).toBe(true);
    expect(isCovered(labelled(tree, 'Back'))).toBe(false);

    await press('Back');
    expect(isCovered(labelled(tree, 'CONNECT'))).toBe(false);

    // Home stays mounted under the other tabs, but the tab bar is still in use there.
    await press('Settings');
    expect(isCovered(labelled(tree, 'CONNECT'))).toBe(true);
    expect(isCovered(labelled(tree, 'Settings'))).toBe(false);
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});

describe('the Donate buttons', () => {
  const originalOS = Platform.OS;
  const { frame } = jest.requireMock('react-native-safe-area-context').initialWindowMetrics;
  let tree: ReactTestRenderer.ReactTestRenderer;
  afterEach(async () => {
    await ReactTestRenderer.act(async () => tree.unmount());
    jest.clearAllMocks();
    jest.restoreAllMocks();
    Platform.OS = originalOS;
    frame.width = 320;
  });

  const renderApp = () =>
    ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
  /** Presses the control with this label, or with this text on it. */
  const press = (label: string) =>
    ReactTestRenderer.act(async () =>
      tree.root
        .findAll(node => typeof node.props.onPress === 'function')
        .find(
          node =>
            String(node.props.accessibilityLabel).startsWith(label) ||
            node.findAllByType(Text).some(text => text.props.children === label),
        )!
        .props.onPress(),
    );

  // Android, because the stand-in for the iOS tabs has no tab bar to press.
  test.each([
    ['Home', 320, true],
    ['Home', 1280, false],
    ['About us', 320, true],
    ['About us', 320, false],
  ])('on %s, %s wide, with Apple Pay available: %s', async (tab, width, available) => {
    Platform.OS = 'android';
    frame.width = width;
    mockCanDonateWithApplePay.mockResolvedValueOnce(available);
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderApp();
    if (tab === 'About us') {
      await press(tab);
      // Home is still mounted, and its button comes first in the tree.
      await ReactTestRenderer.act(async () =>
        tree.root.findByType(AboutScreen).props.onDonate(),
      );
    } else {
      await press('Donate');
    }
    expect(tree.root.findAllByType(DonateScreen)).toHaveLength(available ? 1 : 0);
    expect(openURL.mock.calls).toEqual(
      available ? [] : [['https://www.every.org/openrung-foundation?code=af922628#/donate']],
    );
    if (available) {
      await press('Back');
      expect(tree.root.findAllByType(DonateScreen)).toHaveLength(0);
      expect(tree.root.findAllByType(AboutScreen)).toHaveLength(tab === 'About us' ? 1 : 0);
    }
  });

  test('go back to a running donation even where Apple Pay is no longer available', async () => {
    Platform.OS = 'android';
    let settle!: (outcome: DonationOutcome) => void;
    mockDonateWithApplePay.mockReturnValueOnce(
      new Promise(resolve => {
        settle = resolve;
      }),
    );
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const donateScreens = () => tree.root.findAllByType(DonateScreen);
    await renderApp();
    mockCanDonateWithApplePay.mockResolvedValueOnce(true).mockResolvedValue(false);
    await press('Donate');
    await ReactTestRenderer.act(async () => {
      tree.root.findByType(ApplePayDonateButton).props.onPress();
    });
    await press('Back');
    expect(donateScreens()).toHaveLength(0);

    await press('Donate');
    expect(donateScreens()).toHaveLength(1);
    await press('Back');
    await press('About us');
    const donateOnAbout = () =>
      ReactTestRenderer.act(async () => tree.root.findByType(AboutScreen).props.onDonate());
    await donateOnAbout();
    expect(donateScreens()).toHaveLength(1);
    expect(openURL).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => settle('cancelled'));
    await press('Back');
    await donateOnAbout();
    expect(donateScreens()).toHaveLength(0);
    expect(openURL).toHaveBeenCalledTimes(1);
  });

  test.each(['ios', 'android', 'web'] as const)(
    'stop glowing while the home screen is covered on %s',
    async os => {
      Platform.OS = os;
      const running = new Set<object>();
      jest.spyOn(Animated, 'loop').mockImplementation(() => {
        const loop = { start: () => running.add(loop), stop: () => running.delete(loop) };
        return loop as unknown as Animated.CompositeAnimation;
      });
      await renderApp();
      // The glow and the wordmark's cursor, which blinks on.
      expect(running.size).toBe(2);
      await press('Change location');
      expect(running.size).toBe(1);
      await press('Back');
      expect(running.size).toBe(2);
      // The stand-in for the iOS tabs has no tab bar.
      if (os !== 'ios') {
        await press('Settings');
        expect(running.size).toBe(1);
      }
    },
  );
});

describe('layout direction', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Platform.OS = originalOS;
    setLanguageTag('');
  });

  test('is right-to-left for Persian and Arabic only', () => {
    expect(['fa', 'ar'].map(layoutDirection)).toEqual(['rtl', 'rtl']);
    expect(['en', 'zh-CN', 'zh-TW', 'ru', 'tr', 'vi', 'my'].map(layoutDirection)).toEqual(
      Array(7).fill('ltr'),
    );
  });

  const directions = (tree: ReactTestRenderer.ReactTestRenderer) => ({
    root: tree.root
      .findAll(node => StyleSheet.flatten(node.props.style)?.direction != null)
      .map(node => StyleSheet.flatten(node.props.style).direction)[0],
    tabBar: tree.root.findAll(node => node.props.layoutDirection != null)[0]?.props.layoutDirection,
  });

  test('follows the language chosen in the app on iOS, without a restart', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    for (const [tag, expected] of [['fa', 'rtl'], ['en', 'ltr'], ['ar', 'rtl']]) {
      await ReactTestRenderer.act(async () => setLanguageTag(tag));
      expect(directions(tree)).toEqual({ root: expected, tabBar: expected });
    }
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('is left alone on Android', async () => {
    Platform.OS = 'android';
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    await ReactTestRenderer.act(async () => setLanguageTag('fa'));
    expect(directions(tree)).toEqual({ root: undefined, tabBar: undefined });
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});
