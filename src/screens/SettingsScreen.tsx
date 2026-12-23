/**
 * Settings tab: how the connection behaves, the app language, and where to look when something is
 * wrong. Each row shows its current value, so most questions are answered without opening
 * anything. The desktop client adds its capture mode and, outside TUN mode, the local proxy.
 *
 * Sharing, donating and licenses live on the About tab.
 */
import React, { useCallback } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DesktopProxySection } from '../components/DesktopProxySection';
import { DesktopTunnelModeSection } from '../components/DesktopTunnelModeSection';
import {
  ConsoleIcon,
  GaugeIcon,
  GlobeIcon,
  HelpIcon,
  SplitIcon,
  UpdateIcon,
} from '../components/Icons';
import { RowGroup, SettingRow } from '../components/SettingRow';
import { APP_VERSION, AppConfig } from '../config';
import { languageOptions, useLanguage } from '../i18n';
import { edgePadding, layout, useTabSceneColumns } from '../layout';
import { OpenRungDesktop } from '../native/OpenRungDesktop';
import { useAppSelector } from '../state/store';
import { openAppUpdate } from '../state/updateCheck';
import { palette, type } from '../theme';

export interface SettingsScreenProps {
  onOpenDebug: () => void;
  onOpenLanguage: () => void;
  onOpenSplitTunneling: () => void;
}

export function SettingsScreen({
  onOpenDebug,
  onOpenLanguage,
  onOpenSplitTunneling,
}: SettingsScreenProps): React.JSX.Element {
  const { strings: s, languageTag } = useLanguage();
  const { insets, twoColumns, contentWidth, columnWidth } = useTabSceneColumns();
  const columnStyle = { width: columnWidth };
  // Selectors, not the whole store: on iOS this scene stays mounted behind the other tabs, so
  // it must not re-render on every mirrored native event (log lines, recents).
  const isConnected = useAppSelector(current => current.native.status === 'connected');
  const isIdle = useAppSelector(
    current => current.native.status === 'disconnected' || current.native.status === 'failed',
  );
  const update = useAppSelector(current => current.update);
  const splitTunnelOn = useAppSelector(current => current.splitTunnel.enabled);

  const language = languageOptions.find(option => option.tag === languageTag) ?? languageOptions[0];

  const openUrl = useCallback((url: string) => {
    Linking.openURL(url).catch(() => {
      // Best-effort: ignore devices without a browser handler.
    });
  }, []);

  return (
    <ScrollView style={styles.root} contentContainerStyle={edgePadding(insets, 20)}>
      <View style={[styles.content, { width: contentWidth }]}>
        <Text style={type.screenTitle} accessibilityRole="header">
          {s.settingsTitle}
        </Text>

        {update.tier !== 'none' && update.latestVersion != null ? (
          // Passive update row: present at every tier above 'none'. For 'available' (routine
          // releases, and the ceiling for unsigned manifests) it is the ONLY update UI.
          <RowGroup>
            <SettingRow
              icon={UpdateIcon}
              title={s.updateSettingTitle}
              subtitle={s.updateSettingSubtitle(APP_VERSION, update.latestVersion)}
              onPress={openAppUpdate}
              external
            />
          </RowGroup>
        ) : null}

        <View style={[styles.sections, twoColumns && layout.twoColumns]}>
          <View style={[styles.sections, columnStyle]}>
            <RowGroup header={s.settingsConnectionHeader}>
              <SettingRow
                icon={SplitIcon}
                title={s.splitTunnelSettingTitle}
                subtitle={
                  splitTunnelOn ? s.splitTunnelSettingSubtitleOn : s.splitTunnelSettingSubtitleOff
                }
                onPress={onOpenSplitTunneling}
              />
              <SettingRow
                icon={GaugeIcon}
                title={s.speedTestSettingTitle}
                // Only while connected, so the page measures the tunnel.
                subtitle={isConnected ? s.speedTestSettingSubtitle : s.speedTestRequiresConnection}
                onPress={() => openUrl(AppConfig.SPEED_TEST_URL)}
                disabled={!isConnected}
                external
              />
            </RowGroup>
            {OpenRungDesktop != null ? (
              <DesktopTunnelModeSection desktop={OpenRungDesktop} isIdle={isIdle}>
                <RowGroup header={s.desktopProxyHeader}>
                  <DesktopProxySection desktop={OpenRungDesktop} isConnected={isConnected} />
                </RowGroup>
              </DesktopTunnelModeSection>
            ) : null}
          </View>

          <View style={[styles.sections, columnStyle]}>
            <RowGroup header={s.settingsGeneralHeader}>
              <SettingRow
                icon={GlobeIcon}
                title={s.languageSettingTitle}
                value={language.nativeName ?? language.label(s)}
                onPress={onOpenLanguage}
              />
            </RowGroup>
            <RowGroup header={s.settingsHelpHeader}>
              <SettingRow
                icon={HelpIcon}
                title={s.helpFaqTitle}
                subtitle={s.helpFaqSubtitle}
                onPress={() => openUrl(AppConfig.FAQ_URL)}
                external
              />
              <SettingRow
                icon={ConsoleIcon}
                title={s.debugTitle}
                subtitle={s.debugSettingSubtitle}
                onPress={onOpenDebug}
              />
            </RowGroup>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.screen,
  },
  content: {
    gap: 24,
    alignSelf: 'center',
  },
  sections: {
    gap: 24,
  },
});
