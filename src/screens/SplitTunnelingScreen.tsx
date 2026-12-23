/**
 * Split tunneling screen (presets only, no custom rules editor). Master toggle,
 * BYPASS section (local network + the mutually exclusive ir/cn country presets,
 * defaulted from where the device is), and — Android only, when the app-list
 * module is linked — an APPS section whose "Bypassed apps" row opens a modal
 * picker of installed launcher apps. Changes auto-apply: the store debounces a
 * config push to native, which reconnects the live tunnel to the same target
 * (the footer hint says so). The ROUTING selections here are session-scoped —
 * the next launch starts from the region-derived default again — while the
 * bypassed-apps list is remembered; the second footer line tells the user both.
 * A bad config never breaks connect — native degrades to full-tunnel behavior
 * (contract §1).
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '../components/Icons';
import { ScreenHeader } from '../components/ScreenHeader';
import { RowGroup, SettingRow } from '../components/SettingRow';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useStrings } from '../i18n';
import { edgePadding, layout } from '../layout';
import {
  getInstalledApps,
  isAppListAvailable,
  type InstalledApp,
} from '../native/OpenRungAppList';
import { initializeSplitTunnel, setSplitTunnel, useAppSelector } from '../state/store';
import { palette, tokens, type } from '../theme';

export interface SplitTunnelingScreenProps {
  onBack: () => void;
}

/** The v1 country presets. Mutually exclusive — at most one is ever active. */
type CountryCode = 'ir' | 'cn';

export function SplitTunnelingScreen({ onBack }: SplitTunnelingScreenProps): React.JSX.Element {
  const s = useStrings();
  const insets = useSafeAreaInsets();
  const splitTunnel = useAppSelector(current => current.splitTunnel);
  // Per-app bypass is Android-only (iOS has no OS-level per-app exclusion), and the footer copy
  // below must only promise what this build can actually show.
  const showApps = Platform.OS === 'android' && isAppListAvailable;

  useEffect(() => {
    // Ensure this session's default reached native even when the screen is rendered outside the
    // normal App launch flow. The store coalesces this with the launch call, and a local edit
    // made first still wins because the push always serializes the latest state.
    initializeSplitTunnel();
  }, []);

  const toggleCountry = useCallback(
    (code: CountryCode, on: boolean) => {
      // The presets are mutually exclusive (see SplitTunnelState.bypassCountries): a device is in
      // one country, and adding the other only pushes a whole country's domains onto the direct
      // path where they cannot help. Switching one on replaces the other rather than joining it,
      // which the rows show immediately — the other switch flips off in the same render.
      setSplitTunnel({
        bypassCountries: on
          ? [code]
          : splitTunnel.bypassCountries.filter(preset => preset !== code),
      });
    },
    [splitTunnel.bypassCountries],
  );

  const bypassRow = (
    title: string,
    subtitle: string,
    value: boolean,
    onChange: (on: boolean) => void,
  ) => (
    <SettingRow
      title={title}
      subtitle={subtitle}
      trailing={
        <ToggleSwitch
          label={title}
          value={value}
          onChange={onChange}
          disabled={!splitTunnel.enabled}
        />
      }
    />
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={edgePadding(insets, 8)}>
      <View style={[styles.content, layout.column]}>
        <ScreenHeader title={s.splitTunnelHeader} onBack={onBack} />

        <RowGroup note={s.splitTunnelApplyHint}>
          <SettingRow
            title={s.splitTunnelMasterTitle}
            subtitle={s.splitTunnelMasterSubtitle}
            trailing={
              <ToggleSwitch
                label={s.splitTunnelMasterTitle}
                value={splitTunnel.enabled}
                onChange={enabled => setSplitTunnel({ enabled })}
              />
            }
          />
        </RowGroup>

        {/* The country presets are session-scoped while bypassed apps are remembered, so say so
            rather than letting a preset silently vanish. Only the Android build mentions apps:
            elsewhere there is no apps section to refer to. */}
        <View style={!splitTunnel.enabled && styles.sectionDimmed}>
          <RowGroup
            header={s.splitTunnelBypassHeader}
            note={showApps ? s.splitTunnelResetHintWithApps : s.splitTunnelResetHint}
          >
            {bypassRow(s.splitTunnelLanTitle, s.splitTunnelLanSubtitle, splitTunnel.bypassLan, on =>
              setSplitTunnel({ bypassLan: on }),
            )}
            {bypassRow(
              s.splitTunnelIranTitle,
              s.splitTunnelIranSubtitle,
              splitTunnel.bypassCountries.includes('ir'),
              on => toggleCountry('ir', on),
            )}
            {bypassRow(
              s.splitTunnelChinaTitle,
              s.splitTunnelChinaSubtitle,
              splitTunnel.bypassCountries.includes('cn'),
              on => toggleCountry('cn', on),
            )}
          </RowGroup>
        </View>

        {showApps ? (
          <RowGroup header={s.splitTunnelAppsHeader}>
            <AppPickerRow excludedApps={splitTunnel.excludedApps} />
          </RowGroup>
        ) : null}
      </View>
    </ScrollView>
  );
}

/**
 * "Bypassed apps" row + modal picker: a list of installed launcher apps, each row toggling
 * membership in excludedApps, with a loading line while the native query resolves.
 */
function AppPickerRow({ excludedApps }: { excludedApps: string[] }): React.JSX.Element {
  const s = useStrings();
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState<InstalledApp[] | null>(null);

  const onOpen = useCallback(() => {
    setOpen(true);
    if (apps == null) {
      getInstalledApps()
        .then(loaded => {
          setApps(loaded);
          // Prune entries whose app is no longer installed: the picker only lists installed apps,
          // so a package the user later uninstalled could otherwise never be unchecked and would
          // linger forever in excluded_packages (and in the "N apps" count). Guard on a non-empty
          // result so a spurious empty list never wipes the user's selections.
          if (loaded.length > 0) {
            const installed = new Set(loaded.map(app => app.packageName));
            const pruned = excludedApps.filter(pkg => installed.has(pkg));
            if (pruned.length !== excludedApps.length) {
              setSplitTunnel({ excludedApps: pruned });
            }
          }
        })
        .catch(() => {
          // Best-effort: an unavailable list just shows the empty line.
          setApps([]);
        });
    }
  }, [apps, excludedApps]);

  const toggleApp = useCallback(
    (packageName: string) => {
      const next = excludedApps.includes(packageName)
        ? excludedApps.filter(existing => existing !== packageName)
        : [...excludedApps, packageName];
      setSplitTunnel({ excludedApps: next });
    },
    [excludedApps],
  );

  return (
    <>
      <SettingRow
        title={s.splitTunnelAppsTitle}
        subtitle={s.splitTunnelAppsSubtitle(excludedApps.length)}
        onPress={onOpen}
      />
      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalMenu}>
            <Text style={styles.modalTitle}>{s.splitTunnelAppPickerTitle}</Text>
            <ScrollView style={styles.modalList}>
              {apps == null ? (
                <Text style={styles.modalNotice}>{s.splitTunnelAppPickerLoading}</Text>
              ) : apps.length === 0 ? (
                <Text style={styles.modalNotice}>{s.splitTunnelAppPickerEmpty}</Text>
              ) : (
                apps.map(app => (
                  <Pressable
                    key={app.packageName}
                    onPress={() => toggleApp(app.packageName)}
                    style={({ pressed }) => [styles.modalItem, pressed && styles.modalItemPressed]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: excludedApps.includes(app.packageName) }}
                  >
                    <Text style={styles.modalItemLabel}>{app.label}</Text>
                    {excludedApps.includes(app.packageName) ? (
                      <CheckIcon color={palette.terminalGreen} size={20} strokeWidth={2.4} />
                    ) : null}
                  </Pressable>
                ))
              )}
            </ScrollView>
            <Pressable
              onPress={() => setOpen(false)}
              style={styles.modalClose}
              accessibilityRole="button"
            >
              <Text style={styles.modalCloseLabel}>{s.splitTunnelAppPickerClose}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    gap: 24,
  },
  // Bypass rows read as inert while the master toggle is off (switches are disabled too).
  sectionDimmed: {
    opacity: 0.45,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalMenu: {
    width: '86%',
    maxWidth: tokens.contentMaxWidth,
    maxHeight: '76%',
    borderRadius: tokens.radiusLg,
    backgroundColor: palette.panel,
    borderWidth: 1,
    borderColor: palette.borderDim,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  modalTitle: {
    color: palette.terminalGreen,
    fontWeight: 'bold',
    fontSize: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  modalList: {
    flexGrow: 0,
  },
  modalNotice: {
    color: palette.dimText,
    fontSize: 13,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalItemPressed: {
    backgroundColor: palette.fabBackground,
  },
  modalItemLabel: {
    ...type.rowTitle,
    flex: 1,
  },
  modalClose: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  modalCloseLabel: {
    color: palette.terminalGreen,
    fontWeight: 'bold',
    fontSize: 14,
  },
});
