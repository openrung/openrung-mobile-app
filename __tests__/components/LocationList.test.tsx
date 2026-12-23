import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ActivityIndicator, FlatList, Text } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { LocationList, type LocationListProps } from '../../src/components/LocationList';
import { AUTO_TARGET } from '../../src/model/connectionTarget';
import type { ExitNodeRegion } from '../../src/model/exitNode';
import type { RecentNode } from '../../src/native/types';

const REGIONS: ExitNodeRegion[] = [
  {
    countryCode: 'JP',
    countryName: 'Japan',
    city: 'Tokyo',
    latitude: 35.6895,
    longitude: 139.6917,
    nodeCount: 2,
    relays: [
      { id: 'relay_jp1', label: 'proud-falcon', nodeClass: 'foundation' },
      { id: 'relay_jp2', label: null, nodeClass: 'volunteer' },
    ],
  },
  {
    countryCode: 'DE',
    countryName: 'Germany',
    city: 'Berlin',
    latitude: 52.52,
    longitude: 13.405,
    nodeCount: 1,
    relays: [{ id: 'relay_de1', label: 'zesty-tapir', nodeClass: 'volunteer' }],
  },
  {
    countryCode: 'DE',
    countryName: 'Germany',
    city: null,
    latitude: 51.16,
    longitude: 10.45,
    nodeCount: 1,
    relays: [{ id: 'relay_de2', label: 'a-relay', nodeClass: 'foundation' }],
  },
];

function recent(relayId: string | undefined, relayName: string | undefined): RecentNode {
  return {
    countryCode: 'JP',
    relayId,
    relayName,
    label: 'Tokyo, Japan',
    latitude: 36.2,
    longitude: 138.25,
  };
}

const BASE: LocationListProps = {
  regions: REGIONS,
  directoryStatus: 'loaded',
  recents: [],
  target: AUTO_TARGET,
  onSelect: jest.fn(),
  onRefresh: jest.fn(),
};

let mounted: ReactTestRenderer.ReactTestRenderer | undefined;

async function render(
  props: Partial<LocationListProps> = {},
): Promise<ReactTestRenderer.ReactTestRenderer> {
  await ReactTestRenderer.act(async () => {
    mounted = ReactTestRenderer.create(<LocationList {...BASE} {...props} />);
  });
  return mounted!;
}

/** What a screen reader calls each choice, in order. */
function choices(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  return pressables(tree)
    .filter(node => node.props.accessibilityRole === 'radio')
    .map(node => node.props.accessibilityLabel);
}

/** Pressable instances: the only nodes that own both props (host views get neither). */
function pressables(
  tree: ReactTestRenderer.ReactTestRenderer,
): ReactTestRenderer.ReactTestInstance[] {
  return tree.root.findAll(
    node => typeof node.props.onPress === 'function' && node.props.accessibilityRole != null,
  );
}

function press(tree: ReactTestRenderer.ReactTestRenderer, label: string): Promise<void> {
  const target = pressables(tree).find(node => node.props.accessibilityLabel === label)!;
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

describe('LocationList choices', () => {
  it('lists Automatic first, then one row per country', async () => {
    expect(choices(await render())).toEqual([
      'Automatic, Picks the best relay for you',
      'Germany, 2 relays · Berlin',
      'Japan, 2 relays · Tokyo',
    ]);
  });

  it('checks the current choice only', async () => {
    const tree = await render({
      target: { kind: 'country', countryCode: 'JP', countryName: 'Japan' },
    });
    const checked = pressables(tree)
      .filter(node => node.props.accessibilityState?.checked === true)
      .map(node => node.props.accessibilityLabel);
    expect(checked).toEqual(['Japan, 2 relays · Tokyo']);
  });

  it('selects a whole country with one tap', async () => {
    const onSelect = jest.fn();
    await press(await render({ onSelect }), 'Japan, 2 relays · Tokyo');
    expect(onSelect).toHaveBeenCalledWith({
      kind: 'country',
      countryCode: 'JP',
      countryName: 'Japan',
    });
  });

  it('opens a country without choosing it, and then selects one exact relay', async () => {
    const onSelect = jest.fn();
    const tree = await render({ onSelect });
    await press(tree, 'Choose a specific relay: Japan');
    expect(onSelect).not.toHaveBeenCalled();
    // Each relay carries its own class; a missing label falls back to the bare id.
    expect(choices(tree).slice(-2)).toEqual([
      'proud-falcon, Tokyo, Official',
      'jp2, Tokyo, Volunteer',
    ]);

    await press(tree, 'jp2, Tokyo, Volunteer');
    expect(onSelect).toHaveBeenCalledWith({
      kind: 'relay',
      countryCode: 'JP',
      relayId: 'relay_jp2',
      relayName: 'jp2',
      location: 'Tokyo, Japan',
    });

    await press(tree, 'Choose a specific relay: Japan');
    expect(choices(tree)).toHaveLength(3);
  });

  it('opens on the country of a tapped map marker', async () => {
    expect(choices(await render({ focus: { countryCode: 'JP' } }))).toContain(
      'proud-falcon, Tokyo, Official',
    );
  });
});

describe('LocationList recents', () => {
  const FALCON = 'Tokyo, Japan, proud-falcon, Official';

  it('selects the exact relay', async () => {
    const onSelect = jest.fn();
    const tree = await render({ onSelect, recents: [recent('relay_jp1', 'proud-falcon')] });
    await press(tree, FALCON);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'relay', relayId: 'relay_jp1', countryCode: 'JP' }),
    );
  });

  it('hides relays the broker no longer lists and entries without an exact relay', async () => {
    const tree = await render({
      recents: [
        recent('relay_jp1', 'proud-falcon'),
        recent('relay_gone', 'retired-otter'),
        recent(undefined, undefined),
      ],
    });
    expect(choices(tree)).toHaveLength(4);
    expect(choices(tree)[1]).toBe(FALCON);
  });

  it('drops the section when nothing in it can be connected to', async () => {
    const tree = await render({ recents: [recent('relay_gone', 'retired-otter')] });
    expect(tree.root.findAllByProps({ children: 'Recents' })).toHaveLength(0);
  });

  it('keeps them while the directory is unavailable', async () => {
    // A failed load is no evidence that a relay is gone, and hiding known-good relays then would
    // empty the section exactly when they are most needed.
    const tree = await render({
      regions: [],
      directoryStatus: 'failed',
      recents: [recent('relay_jp1', 'proud-falcon'), recent('relay_x', 'retired-otter')],
    });
    expect(choices(tree)).toEqual([
      'Automatic, Picks the best relay for you',
      'Tokyo, Japan, proud-falcon',
      'Tokyo, Japan, retired-otter',
    ]);
  });
});

describe('LocationList refresh', () => {
  it('re-fetches from the button, and only once at a time', async () => {
    const onRefresh = jest.fn();
    await press(await render({ onRefresh }), 'Refresh');
    expect(onRefresh).toHaveBeenCalledTimes(1);

    const loading = await render({ directoryStatus: 'loading' });
    expect(loading.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    expect(
      pressables(loading).find(node => node.props.accessibilityLabel === 'Refresh')!.props.disabled,
    ).toBe(true);
  });

  it('engages a pull only past the threshold', async () => {
    const onRefresh = jest.fn();
    const tree = await render({ onRefresh });
    const list = tree.root.findByType(FlatList);
    const at = (y: number) => ({ nativeEvent: { contentOffset: { y } } });
    // Dragging into overscroll reveals the calligraphy (Sun Yat-sen's testament), which doubles
    // as the pull indicator.
    await ReactTestRenderer.act(async () => {
      list.props.onScroll(at(-40));
    });
    tree.root.findByProps({ accessibilityLabel: '革命尚未成功，同志仍須努力 - 孫中山' });
    // The shallow drag an incidental overscroll produces is ignored.
    await ReactTestRenderer.act(async () => {
      list.props.onScrollEndDrag(at(-40));
    });
    expect(onRefresh).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => {
      list.props.onScrollEndDrag(at(-160));
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('ignores a pull while a fetch is in flight', async () => {
    const onRefresh = jest.fn();
    const tree = await render({ onRefresh, directoryStatus: 'loading' });
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByType(FlatList)
        .props.onScrollEndDrag({ nativeEvent: { contentOffset: { y: -200 } } });
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('keeps Automatic available with no directory, and offers a retry once it failed', async () => {
    const onRefresh = jest.fn();
    const loading = await render({ regions: [], directoryStatus: 'loading' });
    expect(choices(loading)).toHaveLength(1);
    loading.root.findByProps({ children: 'Loading locations…' });

    const failed = await render({ regions: [], directoryStatus: 'failed', onRefresh });
    const retry = pressables(failed).find(node =>
      node
        .findAllByType(Text)
        .some(text => text.props.children === "Couldn't load locations. Tap to retry."),
    )!;
    await ReactTestRenderer.act(async () => {
      retry.props.onPress();
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
