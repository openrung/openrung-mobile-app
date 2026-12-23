/** What a connect was asked for: any relay (the engine picks), any relay in one country, or one
 *  exact relay. */
export type ConnectTarget = 'auto' | 'country' | 'relay';

export function connectTargetOf(country: string | null, relayId: string | null): ConnectTarget {
  if (relayId) {
    return 'relay';
  }
  return country ? 'country' : 'auto';
}

/**
 * Engine errors that mean the target itself could not be used, as opposed to the device (no
 * network, VPN setup) or the broker. The native layer passes the engine's English text through
 * unchanged, wrapped around the cause. Text this list does not know only costs the friendlier
 * message: the raw error is shown and CONNECT still picks a relay automatically.
 */
const TARGET_FAILURES = [
  'All relay connection attempts failed',
  'target relay not offered by the broker',
  'no usable relay in the requested country',
];

/** The chosen target a failed connect could not reach, or null when the choice was not the
 *  problem. A picked relay or country is never swapped for another one on the user's behalf, so
 *  the home screen uses this to say so and offer the automatic choice. */
export function unreachableTarget(
  target: ConnectTarget,
  lastError: string | null,
  lastErrorCode: string | null,
): 'country' | 'relay' | null {
  if (target === 'auto' || lastErrorCode != null || lastError == null) {
    return null;
  }
  return TARGET_FAILURES.some(text => lastError.includes(text)) ? target : null;
}
