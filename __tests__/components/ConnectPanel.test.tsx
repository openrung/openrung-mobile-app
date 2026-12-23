import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { ConnectPanel, type ConnectPanelProps } from '../../src/components/ConnectPanel';
import { AUTO_TARGET } from '../../src/model/connectionTarget';

const RELAY = {
  name: 'proud-falcon',
  location: 'Tokyo, Japan',
  countryCode: 'JP',
  nodeClass: 'foundation',
} as const;

const JAPAN = { kind: 'country', countryCode: 'JP', countryName: 'Japan' } as const;

const BASE: ConnectPanelProps = {
  status: 'disconnected',
  target: AUTO_TARGET,
  connectedRelay: null,
  connectedAtMs: null,
  errorText: null,
  relayCount: 7,
  onToggle: jest.fn(),
  onChangeLocation: jest.fn(),
  onUseAutomatic: jest.fn(),
};

let mounted: ReactTestRenderer.ReactTestRenderer | undefined;

async function render(
  props: Partial<ConnectPanelProps> = {},
): Promise<ReactTestRenderer.ReactTestRenderer> {
  await ReactTestRenderer.act(async () => {
    mounted = ReactTestRenderer.create(<ConnectPanel {...BASE} {...props} />);
  });
  return mounted!;
}

function texts(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .flatMap(node => node.props.children)
    .filter((value): value is string => typeof value === 'string');
}

function press(tree: ReactTestRenderer.ReactTestRenderer, label: string): Promise<void> {
  const target = tree.root
    .findAll(node => typeof node.props.onPress === 'function')
    .find(node => node.findAllByType(Text).some(text => text.props.children === label))!;
  return ReactTestRenderer.act(async () => {
    target.props.onPress();
  });
}

afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted?.unmount();
  });
  mounted = undefined;
});

describe('ConnectPanel location row', () => {
  it('names the choice the button will act on', async () => {
    expect(texts(await render())).toEqual(
      expect.arrayContaining(['Disconnected', 'Automatic', '7 relays online', 'CONNECT']),
    );
    expect(texts(await render({ target: JAPAN }))).toEqual(
      expect.arrayContaining(['🇯🇵', 'Japan', 'Any available relay']),
    );
  });

  it('describes Automatic when no relay count is known', async () => {
    expect(texts(await render({ relayCount: 0 }))).toContain('Picks the best relay for you');
  });

  it('names the relay in use while connected, whatever was chosen', async () => {
    const text = texts(
      await render({
        status: 'connected',
        connectedRelay: RELAY,
        connectedAtMs: Date.now() - 65_000,
      }),
    );
    expect(text).toEqual(
      expect.arrayContaining(['🇯🇵', 'Tokyo, Japan', 'proud-falcon', 'Official', '00:01:05', 'DISCONNECT']),
    );
    expect(text).not.toContain('Automatic');
  });

  it('draws no flag and no badge for a relay without a known place or class', async () => {
    const text = texts(
      await render({
        status: 'connected',
        connectedRelay: { name: 'proud-falcon', location: null, countryCode: null, nodeClass: null },
      }),
    );
    expect(text).toContain('proud-falcon');
    expect(text.some(value => /[\u{1F1E6}-\u{1F1FF}]/u.test(value))).toBe(false);
    expect(text).not.toContain('Official');
    expect(text).not.toContain('Volunteer');
  });

  it('opens the location list', async () => {
    const onChangeLocation = jest.fn();
    await press(await render({ onChangeLocation }), 'Automatic');
    expect(onChangeLocation).toHaveBeenCalledTimes(1);

  });

  it('still names the choice where the list is already on screen', async () => {
    const tree = await render({
      onChangeLocation: undefined,
      target: {
        kind: 'relay',
        countryCode: 'JP',
        relayId: 'relay-1',
        relayName: 'proud-falcon',
        location: 'Tokyo, Japan',
      },
    });
    expect(texts(tree)).toEqual(expect.arrayContaining(['Tokyo, Japan', 'proud-falcon']));
  });
});

describe('ConnectPanel while connecting', () => {
  it('offers to cancel and starts no clock', async () => {
    const onToggle = jest.fn();
    const tree = await render({
      status: 'connecting',
      onToggle,
      // A stale stamp must not start a clock before the tunnel is up.
      connectedAtMs: Date.now() - 65_000,
    });
    expect(texts(tree)).toEqual(expect.arrayContaining(['Connecting', 'CANCEL']));
    expect(texts(tree)).not.toContain('00:01:05');
    await press(tree, 'CANCEL');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('says so when a connect takes long', async () => {
    jest.useFakeTimers();
    try {
      const tree = await render({ status: 'connecting' });
      expect(texts(tree)).toContain('Finding a working relay…');
      await ReactTestRenderer.act(async () => {
        jest.advanceTimersByTime(12_000);
      });
      expect(texts(tree)).toContain('Still trying. This can take a minute.');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('ConnectPanel after a failure', () => {
  it('shows why, and only while failed', async () => {
    const errorText = 'no relay reachable';
    expect(texts(await render({ status: 'failed', errorText }))).toEqual(
      expect.arrayContaining(["Couldn't connect", errorText]),
    );
    // A stale error must not linger once the next attempt is under way.
    expect(texts(await render({ status: 'connecting', errorText }))).not.toContain(errorText);
  });

  it('offers Automatic only when something else was chosen', async () => {
    const onUseAutomatic = jest.fn();
    const tree = await render({ status: 'failed', target: JAPAN, onUseAutomatic });
    await press(tree, 'Switch to automatic');
    expect(onUseAutomatic).toHaveBeenCalledTimes(1);

    expect(texts(await render({ status: 'failed' }))).not.toContain('Switch to automatic');
  });
});

it('re-stretches the fill disc when the button is resized (window resize)', async () => {
  const tree = await render();
  const button = tree.root.findAll(node => typeof node.props.onLayout === 'function')[0];
  const layout = (width: number, height: number) =>
    ReactTestRenderer.act(async () => {
      button.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height } } });
    });
  const discRadius = (): number => {
    const disc = tree.root.findAll(node => {
      const style = StyleSheet.flatten(node.props.style) as { borderRadius?: number; left?: number };
      return style?.borderRadius != null && style.left != null && node.props.pointerEvents === 'none';
    })[0];
    return (StyleSheet.flatten(disc.props.style) as { borderRadius: number }).borderRadius;
  };

  await layout(300, 56);
  // Connect without a tap: the disc grows from the button center.
  await ReactTestRenderer.act(async () => {
    tree.update(<ConnectPanel {...BASE} status="connecting" />);
  });
  expect(discRadius()).toBeCloseTo(Math.hypot(150, 28), 3);

  // Widen the window: the anchor stays, the radius reaches the new far corner.
  await layout(480, 56);
  expect(discRadius()).toBeCloseTo(Math.hypot(330, 28), 3);
});
