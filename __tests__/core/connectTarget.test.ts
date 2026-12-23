import { connectTargetOf, unreachableTarget } from '../../src/model/connectTarget';

// As the engine words them (openrung connectcore: runLadder, client/selector.go).
const LADDER_FAILED =
  'All relay connection attempts failed. Last error: relay 203.0.113.7:443 is not reachable: i/o timeout';
const RELAY_GONE = 'relay "relay_1": target relay not offered by the broker';
const COUNTRY_EMPTY = 'country US: no usable relay in the requested country';

describe('connectTargetOf', () => {
  it('names the most specific target', () => {
    expect(connectTargetOf(null, null)).toBe('auto');
    expect(connectTargetOf('US', null)).toBe('country');
    expect(connectTargetOf('US', 'relay_1')).toBe('relay');
  });
});

describe('unreachableTarget', () => {
  it('blames the picked target when the engine could not use it', () => {
    expect(unreachableTarget('relay', LADDER_FAILED, null)).toBe('relay');
    expect(unreachableTarget('relay', RELAY_GONE, null)).toBe('relay');
    expect(unreachableTarget('country', LADDER_FAILED, null)).toBe('country');
    expect(unreachableTarget('country', COUNTRY_EMPTY, null)).toBe('country');
  });

  it('never blames an automatic connect', () => {
    expect(unreachableTarget('auto', LADDER_FAILED, null)).toBeNull();
  });

  it('leaves failures that are not about the target alone', () => {
    expect(unreachableTarget('relay', null, null)).toBeNull();
    expect(unreachableTarget('relay', 'Get "https://broker.example/": no such host', null)).toBeNull();
    expect(unreachableTarget('relay', 'local VPN setup failed: denied', null)).toBeNull();
    expect(unreachableTarget('relay', LADDER_FAILED, 'clock_skew')).toBeNull();
  });
});
