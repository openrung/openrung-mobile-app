/**
 * Update-check orchestration (src/state/updateCheck.ts): hydrate-then-fetch, success/failure
 * throttles, the cache-replacement trust ladder, and the dismissal actions — all against an
 * in-memory AsyncStorage and a stubbed verified-manifest client (Jest's react-native preset
 * resolves Platform.OS to 'ios', so fixtures drive the ios manifest section). Candidate routing
 * itself is covered in updateManifest.test.ts.
 */

const mockMemoryStore = new Map<string, string>();
const mockFetchUpdateManifest = jest.fn();
const mockInstallSource = jest.fn<Promise<'play' | 'default' | 'unknown'>, []>();
const mockOpenPlayListing = jest.fn<Promise<void>, []>();
const mockOfferOtaBundles = jest.fn<Promise<void>, [string]>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockMemoryStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockMemoryStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockMemoryStore.delete(key);
    }),
  },
}));

jest.mock('../../src/native/OpenRungInstallSource', () => ({
  installSource: () => mockInstallSource(),
  openPlayListing: () => mockOpenPlayListing(),
}));

jest.mock('../../src/native/OpenRungOta', () => ({
  offerOtaBundles: (offers: string) => mockOfferOtaBundles(offers),
}));

jest.mock('../../src/net/updateManifestClient', () => ({
  ...jest.requireActual('../../src/net/updateManifestClient'),
  fetchUpdateManifest: (...args: unknown[]) => mockFetchUpdateManifest(...args),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Linking } from 'react-native';

import { AppConfig } from '../../src/config';
import {
  decodeUpdateEnvelope,
  setManifestSigningKeysForTests,
} from '../../src/net/updateManifestClient';
import { getSnapshot, resetStoreForTests } from '../../src/state/store';
import {
  UPDATE_CHECKED_AT_STORAGE_KEY,
  UPDATE_DISMISSED_BANNER_STORAGE_KEY,
  UPDATE_DISMISSED_NOTICES_STORAGE_KEY,
  UPDATE_MANIFEST_STORAGE_KEY,
  continueDespiteBlock,
  dismissUpdateBanner,
  dismissUpdateNotice,
  openAppUpdate,
  refreshUpdateManifest,
  resetUpdateCheckForTests,
  startUpdateCheck,
} from '../../src/state/updateCheck';
import {
  TEST_MANIFEST_KEY,
  envelopeFor,
  manifestPayload,
} from '../helpers/updateManifest';

/** Lets the service's fire-and-forget async chains settle. */
async function flush(): Promise<void> {
  for (let i = 0; i < 8; i++) {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  }
}

function mockFetchReturning(...bodies: (string | Error)[]): jest.Mock {
  mockFetchUpdateManifest.mockReset();
  const raw = bodies.find((body): body is string => typeof body === 'string');
  mockFetchUpdateManifest.mockResolvedValue(
    raw === undefined
      ? null
      : {
          url: 'https://broker.openrung.org/api/v1/app-manifest',
          raw,
          decoded: decodeUpdateEnvelope(raw),
        },
  );
  return mockFetchUpdateManifest;
}

beforeEach(() => {
  mockMemoryStore.clear();
  resetStoreForTests();
  resetUpdateCheckForTests();
  setManifestSigningKeysForTests([TEST_MANIFEST_KEY]);
  mockFetchUpdateManifest.mockReset();
  mockInstallSource.mockReset();
  mockInstallSource.mockResolvedValue('default');
  mockOpenPlayListing.mockReset();
  mockOpenPlayListing.mockResolvedValue();
  mockOfferOtaBundles.mockReset();
  mockOfferOtaBundles.mockResolvedValue();
});

afterEach(() => {
  resetUpdateCheckForTests();
  setManifestSigningKeysForTests(null);
});

// APP_VERSION is 0.x.y, so ios latest 9.9.9 is always "behind".
const iosPayload = (ios: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  manifestPayload({ ios, ...extra });

describe('refreshUpdateManifest', () => {
  it('fetches, persists, and mirrors the derived tier into the store', async () => {
    const envelope = envelopeFor(iosPayload({ latest: '9.9.9', min_supported: '0.0.0' }));
    const fetchMock = mockFetchReturning(envelope);

    await refreshUpdateManifest(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSnapshot().update.tier).toBe('available');
    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    expect(mockMemoryStore.get(UPDATE_MANIFEST_STORAGE_KEY)).toBe(envelope);
    expect(Number(mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY))).toBeGreaterThan(0);
  });

  it('throttles after a success and backs off after a failure', async () => {
    const envelope = envelopeFor(iosPayload({ latest: '9.9.9' }));
    const fetchMock = mockFetchReturning(envelope);
    await refreshUpdateManifest(true);
    await refreshUpdateManifest(); // within the 6h window — must not fetch again
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resetUpdateCheckForTests();
    resetStoreForTests();
    mockMemoryStore.clear();
    const failing = mockFetchReturning(
      new Error('down'),
      new Error('down'),
      new Error('down'),
    );
    await refreshUpdateManifest(true);
    expect(getSnapshot().update.tier).toBe('none'); // fail open
    expect(mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY)).toBeUndefined();
    await refreshUpdateManifest(); // inside the 15-min failure backoff — must not fetch
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it('keeps the cache on an equal-stamp verified fetch (no flapping between fronts)', async () => {
    // Two different manifests sharing a generated_at should be impossible under the publisher's
    // stamp-covers-all-inputs invariant; if a front ever serves one anyway, first-writer-wins.
    const first = envelopeFor(
      iosPayload({ latest: '9.9.9' }, { generated_at: '2026-07-22T00:00:00Z' }),
    );
    const second = envelopeFor(
      iosPayload({ latest: '8.8.8' }, { generated_at: '2026-07-22T00:00:00Z' }),
    );
    mockFetchReturning(first);
    await refreshUpdateManifest(true);
    mockFetchReturning(second);
    await refreshUpdateManifest(true);

    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    expect(mockMemoryStore.get(UPDATE_MANIFEST_STORAGE_KEY)).toBe(first);
  });

  it('never lets an older verified manifest roll back a newer one', async () => {
    const newer = envelopeFor(
      iosPayload({ latest: '9.9.9' }, { generated_at: '2026-07-22T00:00:00Z' }),
    );
    const older = envelopeFor(
      iosPayload({ latest: '8.8.8' }, { generated_at: '2026-07-01T00:00:00Z' }),
    );
    mockFetchReturning(newer);
    await refreshUpdateManifest(true);
    mockFetchReturning(older);
    await refreshUpdateManifest(true);

    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    expect(mockMemoryStore.get(UPDATE_MANIFEST_STORAGE_KEY)).toBe(newer);
  });

  it('never lets an unsigned manifest displace a verified one', async () => {
    const signed = envelopeFor(iosPayload({ latest: '9.9.9' }));
    const stripped = envelopeFor(
      iosPayload({ latest: '8.8.8' }, { generated_at: '2027-01-01T00:00:00Z' }),
      { omitSig: true },
    );
    mockFetchReturning(signed);
    await refreshUpdateManifest(true);
    mockFetchReturning(stripped);
    await refreshUpdateManifest(true);

    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    expect(getSnapshot().update.verified).toBe(true);
  });

  it('does not count an all-stale signed replay against a fresher verified cache as a success', async () => {
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9' }, { generated_at: '2026-07-22T00:00:00Z' })),
    );
    await refreshUpdateManifest(true);
    const checkedAtAfterSuccess = mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY);

    // The selector returns an older signed manifest. Orchestration must treat that as a FAILED
    // check — no checkedAt bump, cache untouched.
    const replayed = envelopeFor(
      iosPayload({ latest: '8.8.8' }, { generated_at: '2026-07-01T00:00:00Z' }),
    );
    mockFetchReturning(replayed, replayed, replayed);
    await refreshUpdateManifest(true);

    expect(mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY)).toBe(checkedAtAfterSuccess);
    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
  });

  it('does not count a sig-stripped fetch against a verified cache as a success', async () => {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' })));
    await refreshUpdateManifest(true);
    const checkedAtAfterSuccess = mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY);

    // The selector returns only its unsigned fallback. Orchestration must treat that as a FAILED
    // check: no checkedAt bump, cache untouched.
    const stripped = envelopeFor(iosPayload({ latest: '8.8.8' }), { omitSig: true });
    mockFetchReturning(stripped, stripped, stripped);
    await refreshUpdateManifest(true);

    expect(mockMemoryStore.get(UPDATE_CHECKED_AT_STORAGE_KEY)).toBe(checkedAtAfterSuccess);
    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    expect(getSnapshot().update.verified).toBe(true);
  });

  it('a future persisted checkedAt (clock skew) does not freeze the check cadence', async () => {
    const T0 = 1_800_000_000_000;
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(T0);
    try {
      // Persisted under a clock a year ahead; without the hydrate clamp this would throttle
      // every refresh until wall-clock catches up.
      mockMemoryStore.set(
        UPDATE_MANIFEST_STORAGE_KEY,
        envelopeFor(iosPayload({ latest: '9.9.9' })),
      );
      mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(T0 + 365 * 24 * 3_600_000));
      const fetchMock = mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' })));

      const stop = startUpdateCheck();
      await flush();
      // Clamped to "now": treated as freshly checked, so the cold-start refresh is throttled…
      expect(fetchMock).toHaveBeenCalledTimes(0);

      // …but one ordinary interval later the cadence resumes instead of being frozen for a year.
      nowSpy.mockReturnValue(T0 + 7 * 3_600_000);
      await refreshUpdateManifest();
      stop();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(getSnapshot().update.latestVersion).toBe('9.9.9');
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('unsigned-over-unsigned is last-write-wins', async () => {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' }), { omitSig: true }));
    await refreshUpdateManifest(true);
    mockFetchReturning(envelopeFor(iosPayload({ latest: '8.8.8' }), { omitSig: true }));
    await refreshUpdateManifest(true);

    expect(getSnapshot().update.latestVersion).toBe('8.8.8');
    expect(getSnapshot().update.verified).toBe(false);
  });
});

describe('over-the-air bundle offers', () => {
  const offers = [{ schema: 1, payload_b64: 'AA==', sig: 'ed25519;0;AA==' }];

  it('hands a verified manifest\'s ota list to native, verbatim', async () => {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9', ota: offers })));
    await refreshUpdateManifest(true);
    expect(mockOfferOtaBundles).toHaveBeenCalledTimes(1);
    expect(mockOfferOtaBundles).toHaveBeenCalledWith(JSON.stringify(offers));
  });

  it('never offers from an unsigned manifest', async () => {
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9', ota: offers }), { omitSig: true }),
    );
    await refreshUpdateManifest(true);
    expect(mockOfferOtaBundles).not.toHaveBeenCalled();
  });

  it('reads only its own platform section', async () => {
    mockFetchReturning(
      envelopeFor(manifestPayload({ ios: { latest: '9.9.9' }, android: { latest: '9.9.9', ota: offers } })),
    );
    await refreshUpdateManifest(true);
    expect(mockOfferOtaBundles).not.toHaveBeenCalled();
  });

  it('offers nothing for a manifest without a list, or with one that is not a list', async () => {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' })));
    await refreshUpdateManifest(true);
    mockFetchReturning(
      envelopeFor(
        iosPayload({ latest: '9.9.9', ota: { payload_b64: 'AA==' } }, { generated_at: '2031-01-01T00:00:00Z' }),
      ),
    );
    await refreshUpdateManifest(true);
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9', ota: [] }, { generated_at: '2032-01-01T00:00:00Z' })),
    );
    await refreshUpdateManifest(true);
    expect(mockOfferOtaBundles).not.toHaveBeenCalled();
  });

  it('keeps offering from the verified cache when a front serves an unsigned copy', async () => {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9', ota: offers })));
    await refreshUpdateManifest(true);
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9', ota: [{ other: true }] }), { omitSig: true }),
    );
    await refreshUpdateManifest(true);
    expect(mockOfferOtaBundles.mock.calls).toEqual([[JSON.stringify(offers)]]);
  });

  it('offers the cached manifest at launch, before any fetch', async () => {
    mockMemoryStore.set(
      UPDATE_MANIFEST_STORAGE_KEY,
      envelopeFor(iosPayload({ latest: '9.9.9', ota: offers })),
    );
    mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(Date.now()));
    const stop = startUpdateCheck();
    await flush();
    expect(mockFetchUpdateManifest).not.toHaveBeenCalled();
    expect(mockOfferOtaBundles).toHaveBeenCalledWith(JSON.stringify(offers));
    stop();
  });

  it('still completes the check when native rejects the offer', async () => {
    mockOfferOtaBundles.mockRejectedValue(new Error('native failure'));
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9', ota: offers })));
    await expect(refreshUpdateManifest(true)).resolves.toBeUndefined();
    expect(getSnapshot().update.tier).not.toBe('none');
  });
});

describe('startUpdateCheck', () => {
  it('does not publish or fetch after cleanup while storage is pending', async () => {
    let resolveStorage!: (value: string | null) => void;
    jest.mocked(AsyncStorage.getItem).mockImplementationOnce(
      () => new Promise(resolve => { resolveStorage = resolve; }),
    );
    const listener = jest.spyOn(AppState, 'addEventListener').mockClear();
    try {
      const stop = startUpdateCheck();
      stop();
      resolveStorage(envelopeFor(iosPayload({ latest: '9.9.9' })));
      await flush();
      expect(getSnapshot().update.tier).toBe('none');
      expect(mockFetchUpdateManifest).not.toHaveBeenCalled();
      expect(listener).not.toHaveBeenCalled();
    } finally {
      listener.mockRestore();
    }
  });

  it('keeps one listener across a restart and ignores repeated old cleanup', async () => {
    const remove = jest.fn();
    const listener = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove });
    mockFetchReturning();
    try {
      const stopOld = startUpdateCheck();
      stopOld();
      const stopCurrent = startUpdateCheck();
      await flush();
      expect(listener).toHaveBeenCalledTimes(1);
      stopOld();
      expect(remove).not.toHaveBeenCalled();
      stopCurrent();
      expect(remove).toHaveBeenCalledTimes(1);
    } finally {
      listener.mockRestore();
    }
  });

  it('hydrates a persisted manifest without fetching when the check is fresh', async () => {
    const envelope = envelopeFor(iosPayload({ latest: '9.9.9' }));
    mockMemoryStore.set(UPDATE_MANIFEST_STORAGE_KEY, envelope);
    mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(Date.now()));
    const fetchMock = mockFetchReturning();

    const stop = startUpdateCheck();
    await flush();
    stop();

    expect(getSnapshot().update.tier).toBe('available');
    expect(getSnapshot().update.verified).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops a cached envelope that no longer verifies and refreshes immediately', async () => {
    mockMemoryStore.set(UPDATE_MANIFEST_STORAGE_KEY, 'corrupted{{{');
    mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(Date.now()));
    const fetchMock = mockFetchReturning(
      new Error('down'),
      new Error('down'),
      new Error('down'),
    );

    const stop = startUpdateCheck();
    await flush();
    stop();

    expect(getSnapshot().update.tier).toBe('none');
    expect(mockMemoryStore.has(UPDATE_MANIFEST_STORAGE_KEY)).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not let a checkedAt partial write throttle when the manifest body is missing', async () => {
    mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(Date.now()));
    const envelope = envelopeFor(iosPayload({ latest: '9.9.9' }));
    const fetchMock = mockFetchReturning(envelope);

    const stop = startUpdateCheck();
    await flush();
    stop();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSnapshot().update.latestVersion).toBe('9.9.9');
  });

  it('is idempotent while started', async () => {
    mockMemoryStore.set(UPDATE_CHECKED_AT_STORAGE_KEY, String(Date.now()));
    mockFetchReturning();
    const stop = startUpdateCheck();
    const stopAgain = startUpdateCheck(); // no-op
    await flush();
    stopAgain();
    stop();
  });
});

describe('startUpdateCheck — periodic refresh', () => {
  /**
   * The delay of the periodic timer armed last, and a way to fire it now. Firing cancels the
   * real timeout first: the callback drops its own handle, as it does when the timer really
   * fires, so the service could no longer clear it and it would keep Jest alive for hours.
   */
  function lastArmed(spy: jest.SpyInstance): { delay: number; fire: () => void } {
    const index = spy.mock.calls
      .map(([, delay]) => typeof delay === 'number' && delay >= 1_000)
      .lastIndexOf(true);
    expect(index).toBeGreaterThanOrEqual(0);
    const [callback, delay] = spy.mock.calls[index] as [() => void, number];
    const handle = spy.mock.results[index].value as ReturnType<typeof setTimeout>;
    return {
      delay,
      fire: () => {
        clearTimeout(handle);
        callback();
      },
    };
  }

  it('re-arms from when the last check completed: six hours after a success', async () => {
    const fetchMock = mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' })));
    const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout');
    const nowSpy = jest.spyOn(Date, 'now');
    try {
      const stop = startUpdateCheck();
      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const first = lastArmed(setTimeoutSpy);
      // Armed after the fetch completed, so the tick lands when the throttle has just lapsed.
      expect(first.delay).toBeGreaterThan(AppConfig.UPDATE_CHECK_INTERVAL_MS - 5_000);
      expect(first.delay).toBeLessThanOrEqual(AppConfig.UPDATE_CHECK_INTERVAL_MS);

      const realNow = Date.now();
      nowSpy.mockReturnValue(realNow + first.delay);
      setTimeoutSpy.mockClear();
      first.fire();
      nowSpy.mockRestore();
      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      // The run re-armed the timer for the following check.
      lastArmed(setTimeoutSpy);
      stop();
    } finally {
      nowSpy.mockRestore();
      setTimeoutSpy.mockRestore();
    }
  });

  it('retries fifteen minutes after a failed check, and stops on cleanup', async () => {
    const fetchMock = mockFetchReturning(new Error('down'));
    const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(globalThis, 'clearTimeout');
    try {
      const stop = startUpdateCheck();
      await flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const { delay } = lastArmed(setTimeoutSpy);
      expect(delay).toBeGreaterThan(AppConfig.UPDATE_CHECK_RETRY_MS - 5_000);
      expect(delay).toBeLessThanOrEqual(AppConfig.UPDATE_CHECK_RETRY_MS);

      clearTimeoutSpy.mockClear();
      stop();
      expect(clearTimeoutSpy).toHaveBeenCalled();
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });
});

describe('dismissals and the block override', () => {
  it('banner dismissal persists and downgrades notify -> available', async () => {
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9' }, { promote: 'notify' })),
    );
    await refreshUpdateManifest(true);
    expect(getSnapshot().update.tier).toBe('notify');

    dismissUpdateBanner();
    expect(getSnapshot().update.tier).toBe('available');
    expect(mockMemoryStore.get(UPDATE_DISMISSED_BANNER_STORAGE_KEY)).toBe('9.9.9');
  });

  it('notice dismissal persists by id', async () => {
    const withNotice = {
      id: 'maintenance-1',
      level: 'warn',
      title: { en: 'Heads up' },
      body: { en: 'Something is changing.' },
      url: null,
      expires: null,
    };
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' }, { notice: withNotice })));
    await refreshUpdateManifest(true);
    expect(getSnapshot().update.notice?.id).toBe('maintenance-1');

    dismissUpdateNotice('maintenance-1');
    expect(getSnapshot().update.notice).toBeNull();
    expect(JSON.parse(mockMemoryStore.get(UPDATE_DISMISSED_NOTICES_STORAGE_KEY) ?? '[]')).toEqual([
      'maintenance-1',
    ]);
  });

  it('automatically hides a notice when it expires while the app remains active', async () => {
    const T0 = 1_800_000_000_000;
    jest.useFakeTimers();
    jest.setSystemTime(T0);
    try {
      const withNotice = {
        id: 'maintenance-expiring',
        level: 'info',
        title: { en: 'Heads up' },
        body: { en: 'This message expires shortly.' },
        url: null,
        expires: new Date(T0 + 1_000).toISOString(),
      };
      mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' }, { notice: withNotice })));

      await refreshUpdateManifest(true);
      expect(getSnapshot().update.notice?.id).toBe('maintenance-expiring');

      jest.advanceTimersByTime(1_001);
      expect(getSnapshot().update.notice).toBeNull();
    } finally {
      resetUpdateCheckForTests();
      jest.useRealTimers();
    }
  });

  it('continueDespiteBlock downgrades blocked -> available for the session', async () => {
    mockFetchReturning(
      envelopeFor(iosPayload({ latest: '9.9.9', min_supported: '9.0.0' })),
    );
    await refreshUpdateManifest(true);
    expect(getSnapshot().update.tier).toBe('blocked');

    continueDespiteBlock();
    expect(getSnapshot().update.tier).toBe('available');
  });
});

describe('Play installs', () => {
  const apkNotice = {
    id: 'new-build',
    level: 'info',
    title: { en: 'New build' },
    body: { en: 'Download the new APK.' },
    url: 'https://github.com/openrung/openrung-mobile-app/releases/latest/download/openrung-android.apk',
    expires: null,
  };

  async function startWithApkNotice(): Promise<void> {
    mockFetchReturning(envelopeFor(iosPayload({ latest: '9.9.9' }, { notice: apkNotice })));
    startUpdateCheck();
    await flush();
    expect(mockFetchUpdateManifest).toHaveBeenCalledTimes(1);
  }

  it('never shows a Play install a notice that links to an APK download', async () => {
    mockInstallSource.mockResolvedValue('play');
    await startWithApkNotice();
    expect(getSnapshot().update.tier).toBe('available');
    expect(getSnapshot().update.notice).toBeNull();
  });

  it('shows the same notice to an install no store owns', async () => {
    await startWithApkNotice();
    expect(getSnapshot().update.notice?.url).toBe(apkNotice.url);
  });

  it('hides it while the lookup fails, and asks again on the next foreground', async () => {
    let onChange: ((status: string) => void) | undefined;
    const listener = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      handler: (status: string) => void,
    ) => {
      onChange = handler;
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);
    try {
      mockInstallSource.mockResolvedValue('unknown');
      await startWithApkNotice();
      expect(getSnapshot().update.notice).toBeNull();

      mockInstallSource.mockResolvedValue('default');
      onChange?.('active');
      await flush();
      expect(mockInstallSource).toHaveBeenCalledTimes(2);
      expect(getSnapshot().update.notice?.url).toBe(apkNotice.url);

      // A definite answer is not asked for again.
      onChange?.('active');
      await flush();
      expect(mockInstallSource).toHaveBeenCalledTimes(2);
    } finally {
      listener.mockRestore();
    }
  });
});

describe('openAppUpdate', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  });

  afterEach(() => {
    openURL.mockRestore();
  });

  it('opens the pinned update URL when no store installed the app', async () => {
    await openAppUpdate();
    // Jest runs as iOS, whose pinned destination is the App Store page.
    expect(openURL.mock.calls).toEqual([[AppConfig.APP_STORE_URL]]);
    expect(mockOpenPlayListing).not.toHaveBeenCalled();
  });

  it('opens the Play listing on a Play install', async () => {
    mockInstallSource.mockResolvedValue('play');
    await openAppUpdate();
    expect(mockOpenPlayListing).toHaveBeenCalledTimes(1);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('opens the Play listing, never the direct download, when the lookup failed', async () => {
    mockInstallSource.mockResolvedValue('unknown');
    await openAppUpdate();
    expect(mockOpenPlayListing).toHaveBeenCalledTimes(1);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('never throws, and never falls back to the direct download, when nothing opens', async () => {
    mockInstallSource.mockResolvedValue('play');
    mockOpenPlayListing.mockRejectedValue(new Error('no handler'));
    await expect(openAppUpdate()).resolves.toBeUndefined();
    expect(openURL).not.toHaveBeenCalled();

    mockInstallSource.mockResolvedValue('default');
    openURL.mockRejectedValue(new Error('no browser'));
    await expect(openAppUpdate()).resolves.toBeUndefined();
  });
});
