/**
 * Tiny boxed relay-class label: "Official" in green for Foundation relays, "Volunteer" in orange.
 * Shown on every row that names a relay and in the connect panel while connected.
 */
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { useStrings } from '../i18n';
import type { RelayNodeClass } from '../model/exitNode';
import { palette, tokens } from '../theme';

export interface RelayClassBadgeProps {
  nodeClass: RelayNodeClass;
  style?: StyleProp<ViewStyle>;
}

export function RelayClassBadge({ nodeClass, style }: RelayClassBadgeProps): React.JSX.Element {
  const s = useStrings();
  const official = nodeClass === 'foundation';
  const label = official ? s.relayClassOfficial : s.relayClassVolunteer;
  return (
    <View style={[styles.badge, official ? styles.badgeOfficial : styles.badgeVolunteer, style]}>
      <Text style={[styles.label, official ? styles.labelOfficial : styles.labelVolunteer]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'center',
  },
  badgeOfficial: {
    borderColor: palette.terminalGreen,
    backgroundColor: 'rgba(101, 245, 138, 0.10)',
  },
  badgeVolunteer: {
    borderColor: tokens.volunteer,
    backgroundColor: 'rgba(245, 165, 101, 0.10)',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  labelOfficial: {
    color: palette.terminalGreen,
  },
  labelVolunteer: {
    color: tokens.volunteer,
  },
});
