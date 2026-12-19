import React, { useMemo } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Card, Header, Icon, InfoBanner, ProvenanceBadge, Screen, Text } from '../components';
import { METRICS, METRIC_ORDER } from '../constants/metrics';
import { computeComposition } from '../services/analytics/bodyComposition';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { daysBetween, formatDate } from '../utils/date';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Compare'>;

export const CompareScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, space } = useTheme();
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const measurements = useMeasurementStore(s => s.measurements);

  const { a, b } = useMemo(() => {
    const first = measurements.find(m => m.id === route.params.aId) ?? null;
    const second = measurements.find(m => m.id === route.params.bId) ?? null;
    if (first && second && first.timestamp > second.timestamp) return { a: second, b: first };
    return { a: first, b: second };
  }, [measurements, route.params]);

  if (!a || !b) {
    return (
      <Screen>
        <Header title="Compare" onBack={() => navigation.goBack()} />
        <Card><Text variant="body" tone="muted">One of these readings no longer exists.</Text></Card>
      </Screen>
    );
  }

  const ca = computeComposition(a);
  const cb = computeComposition(b);
  const days = daysBetween(a.timestamp, b.timestamp);

  return (
    <Screen>
      <Header
        title="Compare"
        subtitle={`${days} day${days === 1 ? '' : 's'} apart`}
        onBack={() => navigation.goBack()}
      />

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Side label={formatDate(a.timestamp)} value={toDisplayWeight(a.weightKg, unit).toFixed(1)} unit={weightUnitLabel(unit)} />
          <View style={{ paddingHorizontal: space.md }}>
            <Icon name="chevronRight" size={18} color={colors.textFaint} />
          </View>
          <Side label={formatDate(b.timestamp)} value={toDisplayWeight(b.weightKg, unit).toFixed(1)} unit={weightUnitLabel(unit)} highlight />
        </View>

        <View style={{
          marginTop: space.lg, paddingTop: space.lg,
          borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center',
        }}>
          <DeltaPill
            delta={toDisplayWeight(b.weightKg - a.weightKg, unit)}
            unit={weightUnitLabel(unit)}
            decimals={1}
            large
          />
        </View>
      </Card>

      <View style={{ gap: space.sm, marginTop: space.xl }}>
        {METRIC_ORDER.filter(k => k !== 'weight').map(key => {
          const ra = ca.byKey[key];
          const rb = cb.byKey[key];
          if (!ra || !rb) return null;
          if (ra.value === null && rb.value === null && !ra.text && !rb.text) return null;

          const descriptor = METRICS[key];
          const delta = ra.value !== null && rb.value !== null ? rb.value - ra.value : null;

          return (
            <Card key={key} padded={false}>
              <View style={{ padding: space.lg, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="label" weight="700">{descriptor.label}</Text>
                  <ProvenanceBadge provenance={rb.provenance} compact />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text variant="h3" tone="faint" numeric style={{ flex: 1 }}>
                    {ra.text ?? (ra.value !== null ? ra.value.toFixed(descriptor.decimals) : '—')}
                  </Text>
                  <Text variant="h3" numeric style={{ flex: 1, textAlign: 'center' }}>
                    {rb.text ?? (rb.value !== null ? rb.value.toFixed(descriptor.decimals) : '—')}
                  </Text>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    {delta !== null ? (
                      <DeltaPill delta={delta} unit={descriptor.unit} decimals={descriptor.decimals} />
                    ) : (
                      <Text variant="caption" tone="faint">—</Text>
                    )}
                  </View>
                </View>
              </View>
            </Card>
          );
        })}
      </View>

      <View style={{ marginTop: space.xl }}>
        <InfoBanner
          icon="info"
          message="Differences in estimated metrics inherit the error of their equations. A change smaller than the equation's standard error is noise, not progress."
        />
      </View>
    </Screen>
  );
};

const Side: React.FC<{ label: string; value: string; unit: string; highlight?: boolean }> = ({
  label, value, unit, highlight,
}) => (
  <View style={{ flex: 1, alignItems: 'center', gap: 3 }}>
    <Text variant="micro" tone="faint">{label.toUpperCase()}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2 }}>
      <Text variant="h1" numeric tone={highlight ? 'default' : 'muted'}>{value}</Text>
      <Text variant="caption" tone="faint">{unit}</Text>
    </View>
  </View>
);

const DeltaPill: React.FC<{ delta: number; unit: string; decimals: number; large?: boolean }> = ({
  delta, unit, decimals, large,
}) => {
  const { colors, radius, space } = useTheme();
  const up = delta > 0.001;
  const down = delta < -0.001;
  const color = up ? colors.high : down ? colors.accent : colors.textMuted;

  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: `${color}18`,
      paddingHorizontal: large ? space.lg : space.sm,
      paddingVertical: large ? 7 : 3,
      borderRadius: radius.pill,
    }}>
      <Icon name={up ? 'trendUp' : down ? 'trendDown' : 'minus'} size={large ? 16 : 12} color={color} />
      <Text variant={large ? 'h3' : 'caption'} weight="700" numeric style={{ color }}>
        {up ? '+' : ''}{delta.toFixed(decimals)}{unit ? ` ${unit}` : ''}
      </Text>
    </View>
  );
};
