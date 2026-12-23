import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Linking, Text } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 320, height: 640 }),
}));

import { LanguageProvider } from '../../src/i18n';
import type { NativeVpnState } from '../../src/native/types';
import { SettingsScreen, type SettingsScreenProps } from '../../src/screens/SettingsScreen';
import { applyNativeState, resetStoreForTests, setLanguageTag } from '../../src/state/store';

async function renderSettings(
  props: Partial<SettingsScreenProps> = {},
): Promise<ReactTestRenderer.ReactTestRenderer> {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <LanguageProvider>
        <SettingsScreen
          onOpenDebug={jest.fn()}
          onOpenLanguage={jest.fn()}
          onOpenSplitTunneling={jest.fn()}
          {...props}
        />
      </LanguageProvider>,
    );
  });
  return tree!;
}

function findButton(
  tree: ReactTestRenderer.ReactTestRenderer,
  title: string,
): ReactTestRenderer.ReactTestInstance {
  return tree.root
    .findAll(node => typeof node.props.onPress === 'function')
    .find(node =>
      node.findAllByType(Text).some(text => text.props.children === title),
    )!;
}

async function unmount(
  tree: ReactTestRenderer.ReactTestRenderer,
): Promise<void> {
  await ReactTestRenderer.act(async () => {
    tree.unmount();
  });
}

describe('SettingsScreen split tunneling', () => {
  it('places the split tunneling row first, under Connection, and opens the screen', async () => {
    const onOpenSplitTunneling = jest.fn();
    const tree = await renderSettings({ onOpenSplitTunneling });
    const labels = tree.root
      .findAllByType(Text)
      .map(text => text.props.children)
      .filter((label): label is string => typeof label === 'string');

    expect(labels.indexOf('Connection')).toBeLessThan(
      labels.indexOf('Split tunneling'),
    );
    expect(labels.indexOf('Split tunneling')).toBeLessThan(
      labels.indexOf('General'),
    );
    // Fresh installs start with all three preset bypasses enabled.
    expect(labels).toContain('On. Selected traffic bypasses the relay.');

    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Split tunneling').props.onPress();
    });

    expect(onOpenSplitTunneling).toHaveBeenCalledTimes(1);
    await unmount(tree);
  });
});

describe('SettingsScreen speed test link', () => {
  const CONNECTED: NativeVpnState = {
    status: 'connected',
    relayLabel: 'Tokyo, Japan',
    relayName: null,
    relayClass: null,
    lastError: null,
    lastErrorCode: null,
    logLines: [],
    recents: [],
  };

  function speedTestRow(
    tree: ReactTestRenderer.ReactTestRenderer,
  ): ReactTestRenderer.ReactTestInstance {
    // The row's Pressable, not the SettingRow wrapping it: the one that carries the
    // accessibility props a disabled row must expose.
    return tree.root
      .findAll(
        node =>
          node.props.accessibilityRole === 'link' &&
          typeof node.props.onPress === 'function',
      )
      .find(node =>
        node.findAllByType(Text).some(text => text.props.children === 'Speed test'),
      )!;
  }

  function labelsOf(tree: ReactTestRenderer.ReactTestRenderer): unknown[] {
    return tree.root.findAllByType(Text).map(text => text.props.children);
  }

  afterEach(() => {
    resetStoreForTests();
  });

  it('is disabled with a hint, while disconnected', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = await renderSettings();
    const labels = labelsOf(tree);

    expect(labels).toContain('Connect first to measure the tunnel');
    expect(labels).not.toContain('Opens fast.com in your browser');
    expect(speedTestRow(tree).props.disabled).toBe(true);
    expect(speedTestRow(tree).props.accessibilityState).toEqual({ disabled: true });
    expect(openURL).not.toHaveBeenCalled();

    openURL.mockRestore();
    await unmount(tree);
  });

  it('opens the speed test in the system browser while connected', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = await renderSettings();
    await ReactTestRenderer.act(async () => {
      applyNativeState(CONNECTED);
    });

    expect(labelsOf(tree)).toContain('Opens fast.com in your browser');
    expect(speedTestRow(tree).props.disabled).toBe(false);

    await ReactTestRenderer.act(async () => {
      speedTestRow(tree).props.onPress();
      await Promise.resolve();
    });

    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('https://fast.com');
    openURL.mockRestore();
    await unmount(tree);
  });
});

describe('SettingsScreen general and help', () => {
  it('shows the current language and opens the language list', async () => {
    const onOpenLanguage = jest.fn();
    setLanguageTag('fa');
    const tree = await renderSettings({ onOpenLanguage });
    expect(tree.root.findAllByProps({ children: 'فارسی' }).length).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () => {
      findButton(tree, 'فارسی').props.onPress();
    });
    expect(onOpenLanguage).toHaveBeenCalledTimes(1);
    await unmount(tree);
    resetStoreForTests();
  });

  it('opens the FAQ in the browser', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = await renderSettings();
    await ReactTestRenderer.act(async () => {
      findButton(tree, 'Help and FAQ').props.onPress();
    });
    expect(openURL).toHaveBeenCalledWith('https://openrung.org/faq/');
    openURL.mockRestore();
    await unmount(tree);
  });
});
