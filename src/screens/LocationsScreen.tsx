/**
 * The location list as a screen of its own, pushed over the tabs in the phone layout (the wide
 * layout docks the same list on the home screen). Picking a location connects to it and returns
 * home, where the connect panel shows the progress.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocationList, type CountryFocus } from '../components/LocationList';
import { ScreenHeader } from '../components/ScreenHeader';
import { useStrings } from '../i18n';
import { layout } from '../layout';
import type { ConnectionTarget } from '../model/connectionTarget';
import { refreshDirectory, useAppSelector, type AppState } from '../state/store';
import { useVpnActions } from '../state/useVpnState';
import { palette, tokens } from '../theme';

export interface LocationsScreenProps {
  /** Country to open the list on, or null for the top. */
  countryCode: string | null;
  onBack: () => void;
}

function selectLocations(current: AppState) {
  return {
    regions: current.availableRegions,
    directoryStatus: current.directoryStatus,
    recents: current.native.recents,
    target: current.connectionTarget,
  };
}

export function LocationsScreen({ countryCode, onBack }: LocationsScreenProps): React.JSX.Element {
  const s = useStrings();
  const insets = useSafeAreaInsets();
  const { connectTo } = useVpnActions();
  const { regions, directoryStatus, recents, target } = useAppSelector(selectLocations);
  const [focus] = useState<CountryFocus | null>(() =>
    countryCode != null ? { countryCode } : null,
  );

  // A list that failed to load at launch gets another chance when someone comes looking for it.
  useEffect(() => {
    refreshDirectory();
  }, []);

  const onSelect = useCallback(
    (next: ConnectionTarget) => {
      connectTo(next);
      onBack();
    },
    [connectTo, onBack],
  );
  const onRefresh = useCallback(() => {
    refreshDirectory(true);
  }, []);

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingLeft: insets.left + tokens.edge,
          paddingRight: insets.right + tokens.edge,
        },
      ]}
    >
      <View style={[styles.content, layout.column]}>
        <ScreenHeader title={s.locationsTitle} onBack={onBack} />
        <LocationList
          regions={regions}
          directoryStatus={directoryStatus}
          recents={recents}
          target={target}
          onSelect={onSelect}
          onRefresh={onRefresh}
          focus={focus}
          style={styles.list}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    flex: 1,
    gap: 8,
  },
  // Rows are inset by their own padding, so their text lines up with the header.
  list: {
    flex: 1,
    marginHorizontal: -12,
  },
});
