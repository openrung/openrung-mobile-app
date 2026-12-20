/**
 * Over-the-air update policy (src/state/otaUpdate.ts): a check happens only while connected, at
 * most once per interval, and never throws into the app.
 */
import type { ConnectionStatus } from '../../src/native/types';
import { watchForOtaUpdates, type OtaAvailableUpdate } from '../../src/state/otaUpdate';

const INTERVAL_MS = 1000;

function harness(initial: ConnectionStatus = 'disconnected') {
  let status = initial;
  let nowMs = 0;
  const listeners = new Set<() => void>();
  const checkForUpdate = jest.fn<Promise<OtaAvailableUpdate | null>, []>(async () => null);
  const stop = watchForOtaUpdates({
    client: { checkForUpdate },
    status: () => status,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    intervalMs: INTERVAL_MS,
    now: () => nowMs,
  });
  return {
    checkForUpdate,
    stop,
    setStatus(next: ConnectionStatus) {
      status = next;
      listeners.forEach(listener => listener());
    },
    advance(ms: number) {
      nowMs += ms;
    },
    settle: () => new Promise<void>(resolve => setImmediate(resolve)),
  };
}

describe('over-the-air update checks', () => {
  it('does not check while disconnected or connecting', () => {
    const h = harness();
    h.setStatus('connecting');
    h.setStatus('disconnected');
    expect(h.checkForUpdate).not.toHaveBeenCalled();
  });

  it('checks when the tunnel connects, and at once when it already is', async () => {
    const h = harness();
    h.setStatus('connected');
    expect(h.checkForUpdate).toHaveBeenCalledTimes(1);

    const already = harness('connected');
    expect(already.checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('downloads an update that is found', async () => {
    const h = harness();
    const updateBundle = jest.fn(async () => true);
    h.checkForUpdate.mockResolvedValueOnce({ updateBundle });
    h.setStatus('connected');
    await h.settle();
    expect(updateBundle).toHaveBeenCalledTimes(1);
  });

  it('waits for the interval after an answered check', async () => {
    const h = harness();
    h.setStatus('connected');
    await h.settle();
    h.setStatus('disconnected');
    h.setStatus('connected');
    expect(h.checkForUpdate).toHaveBeenCalledTimes(1);

    h.advance(INTERVAL_MS);
    h.setStatus('disconnected');
    h.setStatus('connected');
    expect(h.checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('retries a failed check at the next connect', async () => {
    const h = harness();
    h.checkForUpdate.mockRejectedValueOnce(new Error('offline'));
    h.setStatus('connected');
    await h.settle();
    h.setStatus('disconnected');
    h.setStatus('connected');
    expect(h.checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('runs one check at a time and swallows a failed download', async () => {
    const h = harness();
    h.checkForUpdate.mockResolvedValueOnce({
      updateBundle: async () => {
        throw new Error('verification failed');
      },
    });
    h.setStatus('connected');
    h.setStatus('connected');
    expect(h.checkForUpdate).toHaveBeenCalledTimes(1);
    await h.settle();
  });

  it('stops checking once stopped', () => {
    const h = harness();
    h.stop();
    h.setStatus('connected');
    expect(h.checkForUpdate).not.toHaveBeenCalled();
  });
});
