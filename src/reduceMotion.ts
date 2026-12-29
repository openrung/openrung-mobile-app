import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * The system's Reduce Motion setting. True until the system has answered: something still can
 * start to move a moment later, but motion that was shown cannot be taken back.
 */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () => {
      // No answer: everything stays still.
    });
    return () => subscription.remove();
  }, []);
  return reduceMotion;
}
