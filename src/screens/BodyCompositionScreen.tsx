import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import {
  Card, Header, Icon, InfoBanner, ProvenanceBadge, Screen, SegmentedControl, Text,
} from '../components';
import { METRICS, METRIC_ORDER } from '../constants/metrics';
import { computeComposition } from '../services/analytics/bodyComposition';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toneColor } from '../theme';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateTime } from '../utils/date';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { MetricResult, Provenance } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BodyComposition'>;

type FilterKey = 'all' | 'measured' | 'estimated' | 'unavailable';

export const BodyCompositionScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const { colors, space } = theme;
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const measurements = useMeasurementStore(s => s.measurements);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const measurement = useMemo(() => {
    const id = route.params?.measurementId;
    return (id ? measurements.find(m => m.id === id) : measurements[0]) ?? null;
  }, [route.params?.measurementId, measurements]);

  const composition = useMemo(
    () => (measurement ? computeComposition(measurement) : null),
    [measurement],
  );

  const visible = useMemo(() => {
    if (!composition) return [];
    const ordered = METRIC_ORDER
      .map(k => composition.byKey[k])
      .filter((r): r is MetricResult => !!r);
    if (filter === 'all') return ordered;
    if (filter === 'measured') return ordered.filter(r => r.provenance === 'measured' || r.provenance === 'calculated');
    if (filter === 'estimated') return ordered.filter(r => r.provenance === 'estimated');
    return ordered.filter(r => r.provenance === 'unavailable');
  }, [composition, filter]);

  const counts = useMemo(() => {
    const c: Record<Provenance, number> = { measured: 0, calculated: 0, estimated: 0, unavailable: 0 };
    composition?.list.forEach(r => { c[r.provenance] += 1; });
    return c;
  }, [composition]);

  if (!measurement || !composition) {
    return (
      <Screen>
        <Header title="Body composition" onBack={() => navigation.goBack()} />
        <Card>
          <Text variant="body" tone="muted">
            No measurements yet. Take a reading and the full breakdown appears here.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="Body composition"
        subtitle={formatDateTime(measurement.timestamp)}
        onBack={() => navigation.goBack()}
      />

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="muted" weight="600">WEIGHT</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text variant="h1" numeric>
                {toDisplayWeight(measurement.weightKg, unit).toFixed(1)}
              </Text>
              <Text variant="label" tone="faint" style={{ marginLeft: 4 }}>{weightUnitLabel(unit)}</Text>
            </View>
          </View>
          <View style={{ width: 1, height: 36, backgroundColor: colors.border }} />
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="muted" weight="600">IMPEDANCE</Text>
            <Text variant="h1" numeric style={{ color: measurement.impedanceOhm ? colors.text : colors.textFaint }}>
              {measurement.impedanceOhm !== null ? `${measurement.impedanceOhm}` : '—'}
            </Text>
          </View>
        </View>

        <View style={{
          flexDirection: 'row', gap: space.sm, marginTop: space.lg,
          paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, flexWrap: 'wrap',
        }}>
          <Text variant="caption" tone="faint">
            {counts.measured} measured · {counts.calculated} calculated · {counts.estimated} estimated · {counts.unavailable} unavailable
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: space.lg }}>
        <SegmentedControl
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'measured', label: 'Measured' },
            { value: 'estimated', label: 'Estimated' },
            { value: 'unavailable', label: 'N/A' },
          ]}
        />
      </View>

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        {visible.map(result => {
          const descriptor = METRICS[result.key];
          const open = expanded === result.key;
          const available = result.provenance !== 'unavailable';
          return (
            <Pressable key={result.key} onPress={() => setExpanded(open ? null : result.key)}>
              <Card padded={false}>
                <View style={{ padding: space.lg, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text variant="body" weight="700">{descriptor.label}</Text>
                      <ProvenanceBadge provenance={result.provenance} compact />
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      {available ? (
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                          <Text variant="h2" numeric>
                            {result.text ?? (result.value !== null ? result.value.toFixed(descriptor.decimals) : '—')}
                          </Text>
                          {descriptor.unit !== '' && result.text === null && (
                            <Text variant="caption" tone="faint">{descriptor.unit}</Text>
                          )}
                        </View>
                      ) : (
                        <Text variant="h3" tone="faint">—</Text>
                      )}
                      {result.band && (
                        <Text variant="caption" style={{ color: toneColor(theme, result.band.tone) }} weight="600">
                          {result.band.label}
                        </Text>
                      )}
                    </View>

                    <Icon name={open ? 'chevronDown' : 'chevronRight'} size={15} color={colors.textFaint} />
                  </View>

                  {open && (
                    <View style={{
                      gap: 6, marginTop: space.xs, paddingTop: space.md,
                      borderTopWidth: 1, borderTopColor: colors.border,
                    }}>
                      <Text variant="caption" tone="muted" style={{ lineHeight: 17 }}>
                        {descriptor.description}
                      </Text>
                      <Text variant="caption" tone="faint">
                        Source: {result.source}
                      </Text>
                    </View>
                  )}
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: space.xl }}>
        <InfoBanner
          tone="warn"
          icon="info"
          title="What these numbers are"
          message={
            'Only weight, bioimpedance and heart rate come off the scale. BMI and standard weight ' +
            'are exact arithmetic. The rest are published-equation estimates with real error bars, ' +
            'and four metrics are left blank because no open equation exists for this hardware. ' +
            'Trends over time are far more useful than any single absolute value.'
          }
          actionLabel="Read the full method"
          onAction={() => navigation.navigate('About')}
        />
      </View>
    </Screen>
  );
};
