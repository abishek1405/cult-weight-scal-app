import React, { useState } from 'react';
import { Alert, View } from 'react-native';

import {
  Avatar, Button, Card, InfoBanner, ListRow, Screen, SectionHeader, SegmentedControl, Text,
} from '../components';
import { APP_VERSION, BUILD_NUMBER } from '../constants/app';
import { csvFilename, csvProvenanceNote, measurementsToCsv } from '../services/analytics/csv';
import { exportTextFile } from '../services/export/fileExport';
import { useBleStore } from '../store/useBleStore';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { ageFromBirthDate } from '../utils/date';
import { formatHeight } from '../utils/units';
import type { MainNav } from './MainScreen';

interface Props {
  navigation: MainNav;
  bottomInset: number;
}

export const SettingsScreen: React.FC<Props> = ({ navigation, bottomInset }) => {
  const { space } = useTheme();
  const { settings, set } = useSettingsStore();
  const { activeProfile, profiles, setActive } = useProfileStore();
  const measurements = useMeasurementStore(s => s.measurements);
  const clearAll = useMeasurementStore(s => s.clearAll);
  const connection = useBleStore(s => s.connection);
  const disconnect = useBleStore(s => s.disconnect);
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    if (measurements.length === 0) {
      Alert.alert('Nothing to export', 'Take a measurement first.');
      return;
    }
    setBusy(true);
    const csv = csvProvenanceNote() + measurementsToCsv(measurements, activeProfile, settings.weightUnit);
    const outcome = await exportTextFile(csvFilename(activeProfile), csv);
    setBusy(false);
    Alert.alert(
      outcome.ok ? 'Export complete' : 'Export failed',
      outcome.ok
        ? outcome.shared
          ? `${measurements.length} readings shared.`
          : `Saved to Downloads:\n${outcome.location}`
        : outcome.error,
    );
  };

  const onClearHistory = () => {
    if (!activeProfile) return;
    Alert.alert(
      'Clear measurement history?',
      `This permanently deletes all ${measurements.length} readings for ${activeProfile.name}. Your profile and settings stay. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            const n = await clearAll(activeProfile.id);
            Alert.alert('History cleared', `${n} readings deleted.`);
          },
        },
      ],
    );
  };

  return (
    <Screen bottomInset={bottomInset}>
      <Text variant="h1" weight="800" style={{ marginBottom: space.lg }}>More</Text>

      {activeProfile && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
            <Avatar name={activeProfile.name} uri={activeProfile.photoUri} size={58} ring />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="h3" weight="700">{activeProfile.name}</Text>
              <Text variant="caption" tone="muted">
                {ageFromBirthDate(activeProfile.birthDate)} years · {activeProfile.sex === 'male' ? 'Male' : 'Female'} ·{' '}
                {formatHeight(activeProfile.heightCm, settings.heightUnit)}
              </Text>
              <Text variant="caption" tone="faint">{measurements.length} readings stored</Text>
            </View>
            <Button
              label="Edit"
              size="sm"
              variant="secondary"
              onPress={() => navigation.navigate('Profile', { profileId: activeProfile.id, mode: 'edit' })}
            />
          </View>
        </Card>
      )}

      <SectionHeader title="Units" />
      <Card>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="muted" weight="600">WEIGHT</Text>
            <SegmentedControl
              size="sm"
              value={settings.weightUnit}
              onChange={v => set('weightUnit', v)}
              options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="muted" weight="600">HEIGHT</Text>
            <SegmentedControl
              size="sm"
              value={settings.heightUnit}
              onChange={v => set('heightUnit', v)}
              options={[{ value: 'cm', label: 'Centimetres' }, { value: 'ft', label: 'Feet & inches' }]}
            />
          </View>
        </View>
      </Card>

      <SectionHeader title="Appearance" />
      <Card>
        <SegmentedControl
          size="sm"
          value={settings.themeMode}
          onChange={v => set('themeMode', v)}
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
            { value: 'system', label: 'System' },
          ]}
        />
      </Card>

      <SectionHeader title="Bluetooth" />
      <Card padded={false}>
        <View style={{ paddingHorizontal: space.lg }}>
          <ListRow
            icon="bluetooth"
            label="Scale connection"
            description={settings.lastDeviceName ?? 'No scale paired yet'}
            value={connection === 'subscribed' ? 'Connected' : 'Offline'}
            onPress={() => navigation.navigate('Scanner', { purpose: 'manage' })}
          />
          <ListRow
            icon="refresh"
            label="Reconnect automatically"
            description="Retry the last scale after an unexpected disconnection"
            toggle={{ value: settings.autoReconnect, onChange: v => set('autoReconnect', v) }}
          />
          <ListRow
            icon="terminal"
            label="Bluetooth debug"
            description="GATT table, raw frames and connection log"
            onPress={() => navigation.navigate('BleDebug')}
          />
          <ListRow
            icon="close"
            label="Forget paired scale"
            description={settings.lastDeviceId ?? 'Nothing stored'}
            last
            onPress={async () => {
              await disconnect();
              await set('lastDeviceId', null);
              await set('lastDeviceName', null);
              Alert.alert('Scale forgotten', 'SmartScale will ask you to pick a device next time.');
            }}
          />
        </View>
      </Card>

      {profiles.length > 1 && (
        <>
          <SectionHeader title="Profiles" subtitle="Each profile keeps its own measurement history" />
          <Card padded={false}>
            <View style={{ paddingHorizontal: space.lg }}>
              {profiles.map((p, i) => (
                <ListRow
                  key={p.id}
                  icon="user"
                  label={p.name}
                  description={`${ageFromBirthDate(p.birthDate)} years · ${formatHeight(p.heightCm, settings.heightUnit)}`}
                  value={p.id === activeProfile?.id ? 'Active' : undefined}
                  last={i === profiles.length - 1}
                  onPress={() => setActive(p.id)}
                />
              ))}
            </View>
          </Card>
        </>
      )}

      <SectionHeader title="Data" />
      <Card padded={false}>
        <View style={{ paddingHorizontal: space.lg }}>
          <ListRow
            icon="user"
            label="Add another profile"
            description="Useful when more than one person uses the scale"
            onPress={() => navigation.navigate('Profile', { mode: 'create' })}
          />
          <ListRow
            icon="download"
            label="Export all data as CSV"
            description={`${measurements.length} readings, including provenance notes`}
            onPress={busy ? undefined : onExport}
          />
          <ListRow
            icon="trash"
            label="Clear measurement history"
            description="Deletes every reading for the active profile"
            danger
            last
            onPress={onClearHistory}
          />
        </View>
      </Card>

      <SectionHeader title="Privacy" />
      <Card>
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="muted" style={{ lineHeight: 21 }}>
            SmartScale has no servers, no analytics and no network permission. Every
            measurement, your profile and your photo stay in a SQLite database inside this
            app's private storage. Uninstalling the app deletes all of it.
          </Text>
          <InfoBanner
            tone="accent"
            icon="lock"
            message="The only data that ever leaves this phone is a CSV you export yourself."
          />
        </View>
      </Card>

      <SectionHeader title="About" />
      <Card padded={false}>
        <View style={{ paddingHorizontal: space.lg }}>
          <ListRow
            icon="info"
            label="About SmartScale"
            description="How the numbers are produced, and the protocol it speaks"
            onPress={() => navigation.navigate('About')}
          />
          <ListRow icon="shield" label="Version" value={`${APP_VERSION} (${BUILD_NUMBER})`} last />
        </View>
      </Card>
    </Screen>
  );
};
