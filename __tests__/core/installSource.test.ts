/**
 * The install-source accessor (src/native/OpenRungInstallSource.ts): store update URLs come only
 * from the Android native module, and every other case, failures included, resolves empty so the
 * build keeps its pinned direct download.
 */
import { NativeModules, Platform } from 'react-native';

type Accessor = typeof import('../../src/native/OpenRungInstallSource');

const PLAY_URLS = [
  'market://details?id=com.openrung.mobile',
  'https://play.google.com/store/apps/details?id=com.openrung.mobile',
];

const originalOs = Platform.OS;

/** Loads a fresh copy of the accessor, which reads the native module once, at import. */
function load(os: string, getStoreUpdateUrls?: jest.Mock): Accessor {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  const modules = NativeModules as Record<string, unknown>;
  modules.OpenRungInstallSource =
    getStoreUpdateUrls === undefined ? undefined : { getStoreUpdateUrls };
  let accessor: Accessor | undefined;
  jest.isolateModules(() => {
    accessor = require('../../src/native/OpenRungInstallSource');
  });
  return accessor!;
}

afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  delete (NativeModules as Record<string, unknown>).OpenRungInstallSource;
});

describe('storeUpdateUrls', () => {
  it('resolves the URLs the Android module reports, asking it once', async () => {
    const native = jest.fn(async () => PLAY_URLS);
    const { storeUpdateUrls } = load('android', native);

    await expect(storeUpdateUrls()).resolves.toEqual(PLAY_URLS);
    await expect(storeUpdateUrls()).resolves.toEqual(PLAY_URLS);
    expect(native).toHaveBeenCalledTimes(1);
  });

  it('resolves empty when the module fails or answers something unexpected', async () => {
    await expect(
      load('android', jest.fn(async () => Promise.reject(new Error('boom')))).storeUpdateUrls(),
    ).resolves.toEqual([]);
    await expect(load('android', jest.fn(async () => null)).storeUpdateUrls()).resolves.toEqual([]);
    await expect(
      load('android', jest.fn(async () => [PLAY_URLS[0], 7])).storeUpdateUrls(),
    ).resolves.toEqual([]);
  });

  it('resolves empty without the module, and off Android', async () => {
    await expect(load('android').storeUpdateUrls()).resolves.toEqual([]);
    const native = jest.fn(async () => PLAY_URLS);
    await expect(load('ios', native).storeUpdateUrls()).resolves.toEqual([]);
    await expect(load('web', native).storeUpdateUrls()).resolves.toEqual([]);
    expect(native).not.toHaveBeenCalled();
  });
});
