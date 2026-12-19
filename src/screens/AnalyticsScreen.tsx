import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  Card, EmptyState, Icon, InfoBanner, LineChart, RingProgress, Screen,
  SectionHeader, SegmentedControl, Text,
} from '../components';
import { METRICS } from '../constants/metrics';
import {
  buildSeries, filterByRange, goalProgress, monthlyBuckets, RANGE_LABEL,
  statsFor, weeklyBuckets, type RangeKey,
} from '../services/analytics/trends';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { MetricKey } from '../types';
import type { MainNav } from './MainScreen';

interface Props {
  navigation: MainNav;
  bottomInset: number;
}

const TRACKED: MetricKey[] = ['weight', 'bmi', 'bodyFatPct', 'muscleMassKg', 'bodyWaterPct'];

export const AnalyticsScreen: React.FC<Props> = ({ navigation, bottomInset }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;

  const measurements = useMeasurementStore(s => s.measurements);
  const profile = useProfileStore(s => s.activeProfile);
  const unit = useSettingsStore(s => s.settings.weightUnit);

  const [range, setRange] = useState<RangeKey>('30d');
  const [metric, setMetric] = useState<MetricKey>('weight');

  const inRange = useMemo(() => filterByRange(measurements, range), [measurements, range]);
  const series = useMemo(() => buildSeries(inRange, metric), [inRange, metric]);
  const stats = useMemo(() => statsFor(series), [series]);

  const weightSeriesAll = useMemo(() => buildSeries(measurements, 'weight'), [measurements]);
  const goal = useMemo(
    () => (profile ? goalProgress(profile, weightSeriesAll) : null),
    [profile, weightSeriesAll],
  );

  const weekly = useMemo(() => weeklyBuckets(series, 8), [series]);
  const monthly = useMemo(() => monthlyBuckets(series, 6), [series]);

  const isWeight = metric === 'weight';
  const descriptor = METRICS[metric];
  const unitLabel = isWeight ? weightUnitLabel(unit) : descriptor.unit;
  const conv = (v: number) => (isWeight ? toDisplayWeight(v, unit) : v);

  if (measurements.length === 0) {
    return (
      <Screen bottomInset={bottomInset}>
        <Text variant="h1" weight="800" style={{ marginBottom: space.lg }}>Trends</Text>
        <EmptyState
          icon="chart"
          title="Nothing to chart yet"
          message="Take at least two measurements and SmartScale will start showing trends, weekly progress and goal projections."
          actionLabel="Measure now"
          onAction={() => navigation.navigate('Measure')}
        />
      </Screen>
    );
  }

  return (
    <Screen bottomInset={bottomInset}>
      <View style={{ marginBottom: space.lg }}>
        <Text variant="h1" weight="800">Trends</Text>
        <Text variant="caption" tone="faint">
          {measurements.length} readings since {new Date(measurements[measurements.length - 1].timestamp).getFullYear()}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm, paddingRight: space.xl }}
        style={{ marginBottom: space.lg, marginHorizontal: -space.xl, paddingHorizontal: space.xl }}
      >
        {TRACKED.map(key => {
          const active = key === metric;
          return (
            <Pressable key={key} onPress={() => setMetric(key)}>
              <View style={{
                paddingHorizontal: space.lg, paddingVertical: space.sm,
                borderRadius: radius.pill,
                backgroundColor: active ? colors.accent : colors.surface,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
              }}>
                <Text
                  variant="label"
                  weight="700"
                  style={{ color: active ? colors.onAccent : colors.textMuted }}
                >
                  {METRICS[key].short}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <SegmentedControl
        size="sm"
        value={range}
        onChange={setRange}
        options={(['7d', '30d', '90d', 'all'] as RangeKey[]).map(r => ({ value: r, label: RANGE_LABEL[r] }))}
      />

      <View style={{ marginTop: space.lg }}>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text variant="caption" tone="muted" weight="600">{descriptor.label.toUpperCase()}</Text>
              {stats ? (
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Text variant="h1" numeric>{conv(stats.last.v).toFixed(descriptor.decimals)}</Text>
                  <Text variant="label" tone="faint">{unitLabel}</Text>
                </View>
              ) : (
                <Text variant="h1" tone="faint">—</Text>
              )}
            </View>

            {stats && (
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 5,
                backgroundColor: deltaTone(stats.delta, colors) + '1A',
                paddingHorizontal: space.md, paddingVertical: 5,
                borderRadius: radius.pill,
              }}>
                <Icon
                  name={stats.delta > 0 ? 'trendUp' : stats.delta < 0 ? 'trendDown' : 'minus'}
                  size={13}
                  color={deltaTone(stats.delta, colors)}
                />
                <Text variant="caption" weight="700" numeric style={{ color: deltaTone(stats.delta, colors) }}>
                  {stats.delta > 0 ? '+' : ''}{conv(stats.delta).toFixed(descriptor.decimals)} {unitLabel}
                </Text>
              </View>
            )}
          </View>

          <View style={{ marginTop: space.lg, marginHorizontal: -space.xs }}>
            <LineChart
              points={series.map(p => ({ t: p.t, v: conv(p.v) }))}
              decimals={descriptor.decimals}
              goal={isWeight && profile?.goalWeightKg ? toDisplayWeight(profile.goalWeightKg, unit) : null}
              goalLabel="Goal"
              height={210}
            />
          </View>

          {stats && (
            <View style={{
              flexDirection: 'row', flexWrap: 'wrap',
              marginTop: space.md, paddingTop: space.md,
              borderTopWidth: 1, borderTopColor: colors.border,
            }}>
              {[
                { label: 'AVERAGE', value: conv(stats.avg).toFixed(descriptor.decimals) },
                { label: 'LOWEST', value: conv(stats.min.v).toFixed(descriptor.decimals) },
                { label: 'HIGHEST', value: conv(stats.max.v).toFixed(descriptor.decimals) },
                { label: 'PER WEEK', value: `${stats.slopePerWeek > 0 ? '+' : ''}${conv(stats.slopePerWeek).toFixed(2)}` },
              ].map(s => (
                <View key={s.label} style={{ width: '25%', alignItems: 'center', gap: 3 }}>
                  <Text variant="label" weight="700" numeric>{s.value}</Text>
                  <Text variant="micro" tone="faint">{s.label}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>

      {goal && (
        <>
          <SectionHeader title="Goal progress" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
              <RingProgress progress={goal.fraction} size={112} thickness={10}>
                <View style={{ alignItems: 'center' }}>
                  <Text variant="h2" numeric>{Math.round(goal.fraction * 100)}%</Text>
                  <Text variant="micro" tone="faint">OF GOAL</Text>
                </View>
              </RingProgress>

              <View style={{ flex: 1, gap: space.sm }}>
                <Row label="Target" value={`${toDisplayWeight(goal.goalWeightKg, unit).toFixed(1)} ${weightUnitLabel(unit)}`} />
                <Row label="Current" value={`${toDisplayWeight(goal.currentWeightKg, unit).toFixed(1)} ${weightUnitLabel(unit)}`} />
                <Row
                  label="Remaining"
                  value={`${Math.abs(toDisplayWeight(goal.remainingKg, unit)).toFixed(1)} ${weightUnitLabel(unit)}`}
                />
                {goal.weeksToGoal !== null && (
                  <Row label="At this rate" value={`${Math.ceil(goal.weeksToGoal)} weeks`} />
                )}
              </View>
            </View>

            {goal.achieved && (
              <View style={{ marginTop: space.lg }}>
                <InfoBanner tone="accent" icon="check" message="You have reached your target weight. Nice work." />
              </View>
            )}
          </Card>
        </>
      )}

      {weekly.length > 1 && (
        <>
          <SectionHeader title="Weekly progress" subtitle={`Average ${descriptor.short.toLowerCase()} per week`} />
          <Card>
            <BucketBars buckets={weekly} decimals={descriptor.decimals} convert={conv} />
          </Card>
        </>
      )}

      {monthly.length > 1 && (
        <>
          <SectionHeader title="Monthly progress" />
          <Card>
            <BucketBars buckets={monthly} decimals={descriptor.decimals} convert={conv} />
          </Card>
        </>
      )}

      <View style={{ marginTop: space.xl }}>
        <InfoBanner
          icon="info"
          message={
            metric === 'weight'
              ? 'Weight is a direct sensor reading, so this trend is as accurate as your scale.'
              : `${descriptor.label} is ${METRICS[metric].description.toLowerCase().startsWith('estimated') ? 'an estimate' : 'derived'}. The shape of the trend is far more trustworthy than any single value.`
          }
        />
      </View>
    </Screen>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    <Text variant="caption" tone="muted">{label}</Text>
    <Text variant="label" weight="700" numeric>{value}</Text>
  </View>
);

const BucketBars: React.FC<{
  buckets: Array<{ label: string; avg: number; count: number; delta: number | null }>;
  decimals: number;
  convert: (v: number) => number;
}> = ({ buckets, decimals, convert }) => {
  const { colors, space, radius } = useTheme();
  const values = buckets.map(b => convert(b.avg));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, height: 120 }}>
        {buckets.map((b, i) => {
          const v = values[i];
          const h = 26 + ((v - min) / range) * 80;
          const isLast = i === buckets.length - 1;
          return (
            <View key={`${b.label}-${i}`} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <Text variant="micro" tone="faint" numeric>{v.toFixed(decimals)}</Text>
              <View style={{
                width: '72%', height: h, borderRadius: radius.sm,
                backgroundColor: isLast ? colors.accent : colors.accentSoft,
                borderWidth: isLast ? 0 : 1,
                borderColor: colors.accentGlow,
              }} />
              <Text variant="micro" tone="faint">{b.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const deltaTone = (delta: number, colors: { accent: string; high: string; textMuted: string }) =>
  delta > 0.05 ? colors.high : delta < -0.05 ? colors.accent : colors.textMuted;
