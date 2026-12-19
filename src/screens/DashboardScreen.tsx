import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import {
  Avatar, Card, Icon, InfoBanner, LineChart, MetricCard, Screen,
  SectionHeader, SegmentedControl, StatusPill, Text, WeightHero, type IconName,
} from '../components';
import { DASHBOARD_METRICS } from '../constants/metrics';
import { computeComposition } from '../services/analytics/bodyComposition';
import { buildSeries, filterByRange, RANGE_LABEL, statsFor, type RangeKey } from '../services/analytics/trends';
import { useBleStore } from '../store/useBleStore';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { greeting } from '../utils/date';
import { formatDelta, toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { MainNav } from './MainScreen';

interface Props {
  navigation: MainNav;
  bottomInset: number;
}

const QUICK: Array<{ key: string; label: string; icon: IconName }> = [
  { key: 'measure', label: 'Measure', icon: 'plus' },
  { key: 'history', label: 'History', icon: 'history' },
  { key: 'body', label: 'Body', icon: 'user' },
  { key: 'analytics', label: 'Trends', icon: 'chart' },
  { key: 'connect', label: 'Connect', icon: 'bluetooth' },
];

export const DashboardScreen: React.FC<Props> = ({ navigation, bottomInset }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;

  const profile = useProfileStore(s => s.activeProfile);
  const measurements = useMeasurementStore(s => s.measurements);
  const loading = useMeasurementStore(s => s.loading);
  const loadMeasurements = useMeasurementStore(s => s.load);
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const connection = useBleStore(s => s.connection);

  const [range, setRange] = React.useState<RangeKey>('30d');

  const latest = measurements[0] ?? null;
  const previous = measurements[1] ?? null;

  const composition = useMemo(() => (latest ? computeComposition(latest) : null), [latest]);

  const rangeSeries = useMemo(
    () => buildSeries(filterByRange(measurements, range), 'weight'),
    [measurements, range],
  );
  const heroSeries = useMemo(
    () => buildSeries(filterByRange(measurements, '30d'), 'weight'),
    [measurements],
  );
  const stats = useMemo(() => statsFor(rangeSeries), [rangeSeries]);

  const onQuick = (key: string) => {
    if (key === 'measure') navigation.navigate('Measure');
    if (key === 'history') navigation.navigate('Main', { tab: 'history' });
    if (key === 'body') navigation.navigate('BodyComposition', {});
    if (key === 'analytics') navigation.navigate('Main', { tab: 'analytics' });
    if (key === 'connect') navigation.navigate('Scanner', { purpose: 'manage' });
  };

  return (
    <Screen
      bottomInset={bottomInset}
      refreshing={loading}
      onRefresh={profile ? () => loadMeasurements(profile.id) : undefined}
    >
      {/* ---------------------------------------------------------- header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl }}>
        <Avatar
          name={profile?.name ?? '?'}
          uri={profile?.photoUri}
          size={46}
          onPress={() => navigation.navigate('Profile', { mode: 'edit' })}
        />
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="faint">{greeting()}</Text>
          <Text variant="h2" numberOfLines={1}>{profile?.name ?? 'SmartScale'}</Text>
        </View>
        <StatusPill state={connection} compact onPress={() => navigation.navigate('Scanner', { purpose: 'manage' })} />
        <Pressable
          onPress={() => navigation.navigate('About')}
          accessibilityLabel="About SmartScale"
          hitSlop={8}
          style={{
            width: 38, height: 38, borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name="bell" size={17} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* ------------------------------------------------------ weight card */}
      <WeightHero measurement={latest} previous={previous} unit={unit} series={heroSeries} />

      {/* ----------------------------------------------------- quick actions */}
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
        {QUICK.map(q => (
          <Pressable
            key={q.key}
            onPress={() => onQuick(q.key)}
            style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{
              alignItems: 'center', gap: 6,
              paddingVertical: space.md,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              borderWidth: 1, borderColor: colors.border,
            }}>
              <Icon name={q.icon} size={18} color={colors.accent} />
              <Text variant="micro" tone="muted" weight="700">{q.label.toUpperCase()}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      {!latest && (
        <View style={{ marginTop: space.xl }}>
          <InfoBanner
            tone="accent"
            icon="bluetooth"
            title="No readings yet"
            message="Connect your Cult scale and step on it barefoot. SmartScale will record the weight, bioimpedance and heart rate it transmits."
            actionLabel="Find my scale"
            onAction={() => navigation.navigate('Scanner', { purpose: 'measure' })}
          />
        </View>
      )}

      {/* -------------------------------------------------- composition grid */}
      {composition && (
        <>
          <SectionHeader
            title="Body composition"
            action="Details"
            onAction={() => navigation.navigate('BodyComposition', { measurementId: latest?.id })}
            subtitle={
              composition.impedanceUsed
                ? 'From your latest reading, including bioimpedance'
                : 'Latest reading had no bioimpedance - stand barefoot for a full analysis'
            }
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {DASHBOARD_METRICS.map(key => {
              const result = composition.byKey[key];
              if (!result) return null;
              return (
                <View key={key} style={{ width: '47.6%', flexGrow: 1 }}>
                  <MetricCard
                    result={result}
                    compact
                    onPress={() => navigation.navigate('BodyComposition', { measurementId: latest?.id })}
                  />
                </View>
              );
            })}
          </View>
        </>
      )}

      {/* --------------------------------------------------------- progress */}
      <SectionHeader
        title="Weight progress"
        action="Analytics"
        onAction={() => navigation.navigate('Main', { tab: 'analytics' })}
      />
      <Card>
        <SegmentedControl
          size="sm"
          value={range}
          onChange={setRange}
          options={(['7d', '30d', '90d', 'all'] as RangeKey[]).map(r => ({ value: r, label: RANGE_LABEL[r] }))}
        />

        <View style={{ marginTop: space.lg, marginHorizontal: -space.xs }}>
          <LineChart
            points={rangeSeries}
            goal={profile?.goalWeightKg ?? null}
            goalLabel="Goal"
            decimals={1}
          />
        </View>

        {stats && (
          <View style={{
            flexDirection: 'row', justifyContent: 'space-between',
            marginTop: space.md, paddingTop: space.md,
            borderTopWidth: 1, borderTopColor: colors.border,
          }}>
            {[
              { label: 'Change', value: `${formatDelta(stats.delta, unit)} ${weightUnitLabel(unit)}` },
              { label: 'Average', value: toDisplayWeight(stats.avg, unit).toFixed(1) },
              { label: 'Lowest', value: toDisplayWeight(stats.min.v, unit).toFixed(1) },
              { label: 'Readings', value: `${stats.count}` },
            ].map(s => (
              <View key={s.label} style={{ alignItems: 'center', flex: 1 }}>
                <Text variant="label" weight="700" numeric>{s.value}</Text>
                <Text variant="micro" tone="faint">{s.label.toUpperCase()}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <View style={{ marginTop: space.xl }}>
        <InfoBanner
          icon="info"
          message="Body fat, muscle mass, water and BMR are estimates from published equations, not sensor readings. Each card shows which is which."
          actionLabel="How these numbers are produced"
          onAction={() => navigation.navigate('About')}
        />
      </View>
    </Screen>
  );
};
