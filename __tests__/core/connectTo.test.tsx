import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

const mockConnect = jest.fn(async () => undefined);
let mockConnectRequest: () => void = () => undefined;
jest.mock('../../src/native/OpenRungVpn', () => ({
  OpenRungVpn: {
    prepare: jest.fn(async () => true),
    connect: (...args: unknown[]) => mockConnect(...(args as [])),
    disconnect: jest.fn(async () => undefined),
    getState: jest.fn(() => new Promise(() => undefined)),
    setSplitTunnelConfig: jest.fn(async () => undefined),
  },
  subscribeConnectRequests: (listener: () => void) => {
    mockConnectRequest = listener;
  },
  subscribeVpnState: jest.fn(),
}));

import { AUTO_TARGET, type ConnectionTarget } from '../../src/model/connectionTarget';
import { getSnapshot } from '../../src/state/store';
import { useVpnActions, type VpnActions } from '../../src/state/useVpnState';

let actions: VpnActions;
function Probe(): null {
  actions = useVpnActions();
  return null;
}

beforeAll(async () => {
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(<Probe />);
  });
});

/** The country and relay arguments of the native connect that `target` leads to. */
async function connectArguments(target: ConnectionTarget): Promise<unknown[]> {
  mockConnect.mockClear();
  await ReactTestRenderer.act(async () => {
    actions.connectTo(target);
  });
  expect(mockConnect).toHaveBeenCalledTimes(1);
  return (mockConnect.mock.calls[0] as unknown[]).slice(1);
}

it('passes each kind of choice to native, and remembers it', async () => {
  expect(await connectArguments(AUTO_TARGET)).toEqual([null, null]);
  expect(
    await connectArguments({ kind: 'country', countryCode: 'JP', countryName: 'Japan' }),
  ).toEqual(['JP', null]);
  const relay = {
    kind: 'relay',
    countryCode: 'JP',
    relayId: 'relay_jp1',
    relayName: 'proud-falcon',
    location: 'Tokyo, Japan',
  } as const;
  expect(await connectArguments(relay)).toEqual(['JP', 'relay_jp1']);
  expect(getSnapshot().connectionTarget).toEqual(relay);
});

it('connects automatically for a widget tap, whatever was chosen before', async () => {
  mockConnect.mockClear();
  await ReactTestRenderer.act(async () => {
    mockConnectRequest();
  });
  expect((mockConnect.mock.calls[0] as unknown[]).slice(1)).toEqual([null, null]);
  expect(getSnapshot().connectionTarget).toEqual(AUTO_TARGET);
});
