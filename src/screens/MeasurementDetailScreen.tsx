import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import {
  Button, Card, Header, InfoBanner, MetricCard, Screen, SectionHeader, Text,
} from '../components';
import { computeComposition } from '../services/analytics/bodyComposition';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateTime } from '../utils/date';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import { METRIC_ORDER } from '../constants/metrics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'MeasurementDetail'>;

export const MeasurementDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, space } = useTheme();
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const measurements = useMeasurementStore(s => s.measurements);
  const remove = useMeasurementStore(s => s.remove);
  const [showRaw, setShowRaw] = useState(false);

  const measurement = measurements.find(m => m.id === route.params.measurementId) ?? null;
  const composition = useMemo(
    () => (measurement ? computeComposition(measurement) : null),
    [measurement],
  );
  const previous = useMemo(() => {
    if (!measurement) return null;
    return measurements.find(m => m.timestamp < measurement.timestamp) ?? null;
  }, [measurements, measurement]);

  if (!measurement || !composition) {
    return (
      <Screen>
        <Header title="Reading" onBack={() => navigation.goBack()} />
        <Card><Text variant="body" tone="muted">This reading no longer exists.</Text></Card>
      </Screen>
    );
  }

  const onDelete = () =>
    Alert.alert('Delete this reading?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => { await remove(measurement.id); navigation.goBack(); },
      },
    ]);

  const frames = measurement.rawFrames?.split('\n').filter(Boolean) ?? [];

  return (
    <Screen>
      <Header
        title="Reading"
        subtitle={formatDateTime(measurement.timestamp)}
        onBack={() => navigation.goBack()}
        right={{ icon: 'trash', onPress: onDelete, label: 'Delete reading' }}
      />

      <Card>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text variant="caption" tone="muted" weight="600">WEIGHT</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Text variant="display" numeric>{toDisplayWeight(measurement.weightKg, unit).toFixed(1)}</Text>
            <Text variant="h2" tone="faint" style={{ marginLeft: 6 }}>{weightUnitLabel(unit)}</Text>
          </View>
        </View>

        <View style={{
          flexDirection: 'row', justifyContent: 'space-around',
          marginTop: space.lg, paddingTop: space.lg,
          borderTopWidth: 1, borderTopColor: colors.border,
        }}>
          {[
            { label: 'IMPEDANCE', value: measurement.impedanceOhm !== null ? `${measurement.impedanceOhm} Ω` : '—' },
            { label: 'HEART RATE', value: measurement.heartRateBpm !== null ? `${measurement.heartRateBpm} bpm` : '—' },
            { label: 'SOURCE', value: measurement.manual ? 'Manual' : 'Bluetooth' },
          ].map(s => (
            <View key={s.label} style={{ alignItems: 'center', gap: 3 }}>
              <Text variant="label" weight="700" numeric>{s.value}</Text>
              <Text variant="micro" tone="faint">{s.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      {previous && (
        <View style={{ marginTop: space.lg }}>
          <Button
            label="Compare with the previous reading"
            icon="compare"
            variant="secondary"
            full
            onPress={() => navigation.navigate('Compare', { aId: previous.id, bId: measurement.id })}
          />
        </View>
      )}

      <SectionHeader title="All metrics" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {METRIC_ORDER.filter(k => k !== 'weight').map(key => (
          <View key={key} style={{ width: '47.6%', flexGrow: 1 }}>
            <MetricCard result={composition.byKey[key]} compact />
          </View>
        ))}
      </View>

      <SectionHeader
        title="Capture details"
        action={showRaw ? 'Hide frames' : `Show ${frames.length} frames`}
        onAction={() => setShowRaw(s => !s)}
      />
      <Card>
        <View style={{ gap: space.sm }}>
          <Detail label="Device" value={measurement.deviceName ?? '—'} />
          <Detail label="Device id" value={measurement.deviceId ?? '—'} />
          <Detail label="Protocol adapter" value={measurement.adapterId} />
          <Detail label="Profile snapshot" value={`${measurement.ageYears} yrs · ${measurement.sex} · ${Math.round(measurement.heightCm)} cm`} />
        </View>

        {showRaw && (
          <View style={{ marginTop: space.lg, gap: 3 }}>
            {frames.length === 0 ? (
              <Text variant="caption" tone="faint">No raw frames stored for this reading.</Text>
            ) : (
              frames.slice(0, 80).map((f, i) => (
                <Text key={i} variant="mono" tone="faint" selectable>{f}</Text>
              ))
            )}
            {frames.length > 80 && (
              <Text variant="caption" tone="faint">…and {frames.length - 80} more.</Text>
            )}
          </View>
        )}
      </Card>

      <View style={{ marginTop: space.lg }}>
        <InfoBanner
          icon="info"
          message="Estimates are recomputed from the stored weight, impedance and the profile snapshot above every time this screen opens, so improving an equation improves your whole history."
        />
      </View>
    </Screen>
  );
};

const Detail: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <Text variant="caption" tone="muted">{label}</Text>
    <Text variant="caption" weight="600" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Text>
  </View>
);
