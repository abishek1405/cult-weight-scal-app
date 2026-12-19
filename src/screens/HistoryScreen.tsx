import React, { useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import {
  Button, Card, EmptyState, Icon, InfoBanner, Screen, SegmentedControl, Text,
} from '../components';
import { computeComposition } from '../services/analytics/bodyComposition';
import { csvFilename, csvProvenanceNote, measurementsToCsv } from '../services/analytics/csv';
import { filterByRange, RANGE_LABEL, type RangeKey } from '../services/analytics/trends';
import { exportTextFile } from '../services/export/fileExport';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { formatDate, formatTime } from '../utils/date';
import { toDisplayWeight, weightUnitLabel } from '../utils/units';
import type { Measurement } from '../types';
import type { MainNav } from './MainScreen';

interface Props {
  navigation: MainNav;
  bottomInset: number;
}

export const HistoryScreen: React.FC<Props> = ({ navigation, bottomInset }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;

  const measurements = useMeasurementStore(s => s.measurements);
  const remove = useMeasurementStore(s => s.remove);
  const profile = useProfileStore(s => s.activeProfile);
  const unit = useSettingsStore(s => s.settings.weightUnit);

  const [search, setSearch] = useState('');
  const [range, setRange] = useState<RangeKey>('all');
  const [compareMode, setCompareMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const filtered = useMemo(() => {
    const byRange = filterByRange(measurements, range);
    const q = search.trim().toLowerCase();
    if (!q) return byRange;
    return byRange.filter(m => {
      const date = formatDate(m.timestamp).toLowerCase();
      const device = (m.deviceName ?? '').toLowerCase();
      const weight = toDisplayWeight(m.weightKg, unit).toFixed(1);
      return date.includes(q) || device.includes(q) || weight.includes(q);
    });
  }, [measurements, range, search, unit]);

  const onDelete = (m: Measurement) => {
    Alert.alert(
      'Delete this reading?',
      `${formatDate(m.timestamp)} at ${formatTime(m.timestamp)} · ${toDisplayWeight(m.weightKg, unit).toFixed(1)} ${weightUnitLabel(unit)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove(m.id) },
      ],
    );
  };

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length === 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const onExport = async () => {
    if (filtered.length === 0) return;
    setExporting(true);
    const csv = csvProvenanceNote() + measurementsToCsv(filtered, profile, unit);
    const outcome = await exportTextFile(csvFilename(profile), csv);
    setExporting(false);

    if (outcome.ok) {
      Alert.alert(
        'Export complete',
        outcome.shared
          ? `${filtered.length} readings shared.`
          : `${filtered.length} readings saved to your Downloads folder.\n\n${outcome.location}`,
      );
    } else {
      Alert.alert('Export failed', outcome.error);
    }
  };

  if (measurements.length === 0) {
    return (
      <Screen bottomInset={bottomInset}>
        <Text variant="h1" weight="800" style={{ marginBottom: space.lg }}>History</Text>
        <EmptyState
          icon="history"
          title="No readings stored"
          message="Every measurement you take is saved to a local SQLite database on this phone and listed here."
          actionLabel="Measure now"
          onAction={() => navigation.navigate('Measure')}
        />
        <Button
          label="Add a reading by hand"
          icon="plus"
          variant="ghost"
          full
          onPress={() => navigation.navigate('ManualEntry')}
        />
      </Screen>
    );
  }

  return (
    <Screen bottomInset={bottomInset}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.lg }}>
        <View style={{ flex: 1 }}>
          <Text variant="h1" weight="800">History</Text>
          <Text variant="caption" tone="faint">
            {filtered.length} of {measurements.length} readings
          </Text>
        </View>
        <Pressable
          onPress={() => { setCompareMode(c => !c); setSelected([]); }}
          hitSlop={8}
          style={{
            width: 38, height: 38, borderRadius: radius.md,
            backgroundColor: compareMode ? colors.accent : colors.surfaceAlt,
            borderWidth: 1, borderColor: compareMode ? colors.accent : colors.border,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name="compare" size={17} color={compareMode ? colors.onAccent : colors.textMuted} />
        </Pressable>
      </View>

      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: space.sm,
        backgroundColor: colors.surfaceAlt, borderRadius: radius.md,
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: space.md, marginBottom: space.md,
      }}>
        <Icon name="search" size={16} color={colors.textFaint} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by date, weight or device"
          placeholderTextColor={colors.textFaint}
          style={{ flex: 1, color: colors.text, fontSize: 14, paddingVertical: 11 }}
        />
        {search !== '' && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Icon name="close" size={15} color={colors.textFaint} />
          </Pressable>
        )}
      </View>

      <SegmentedControl
        size="sm"
        value={range}
        onChange={setRange}
        options={(['7d', '30d', '90d', 'all'] as RangeKey[]).map(r => ({ value: r, label: RANGE_LABEL[r] }))}
      />

      {compareMode && (
        <View style={{ marginTop: space.md }}>
          <InfoBanner
            tone="accent"
            icon="compare"
            title={selected.length === 2 ? 'Two readings selected' : 'Pick two readings'}
            message={
              selected.length === 2
                ? 'Tap compare to see what changed between them.'
                : `Select ${2 - selected.length} more reading${selected.length === 1 ? '' : 's'} to compare.`
            }
            actionLabel={selected.length === 2 ? 'Compare now' : undefined}
            onAction={
              selected.length === 2
                ? () => navigation.navigate('Compare', { aId: selected[0], bId: selected[1] })
                : undefined
            }
          />
        </View>
      )}

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        {filtered.map((m, i) => {
          const comp = computeComposition(m);
          const prev = filtered[i + 1];
          const delta = prev ? m.weightKg - prev.weightKg : null;
          const isSelected = selected.includes(m.id);

          return (
            <Pressable
              key={m.id}
              onPress={() =>
                compareMode ? toggleSelect(m.id) : navigation.navigate('MeasurementDetail', { measurementId: m.id })
              }
              onLongPress={() => !compareMode && onDelete(m)}
            >
              <Card padded={false} tone={isSelected ? 'accent' : 'default'}>
                <View style={{ padding: space.lg, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    {compareMode && (
                      <View style={{
                        width: 22, height: 22, borderRadius: 11,
                        borderWidth: 2,
                        borderColor: isSelected ? colors.accent : colors.border,
                        backgroundColor: isSelected ? colors.accent : 'transparent',
                        alignItems: 'center', justifyContent: 'center',
                      }}>
                        {isSelected && <Icon name="check" size={12} color={colors.onAccent} strokeWidth={3} />}
                      </View>
                    )}

                    <View style={{ flex: 1 }}>
                      <Text variant="body" weight="700">{formatDate(m.timestamp)}</Text>
                      <Text variant="caption" tone="faint">
                        {formatTime(m.timestamp)}
                        {m.manual ? ' · manual entry' : m.deviceName ? ` · ${m.deviceName}` : ''}
                      </Text>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                        <Text variant="h2" numeric>{toDisplayWeight(m.weightKg, unit).toFixed(1)}</Text>
                        <Text variant="caption" tone="faint">{weightUnitLabel(unit)}</Text>
                      </View>
                      {delta !== null && (
                        <Text
                          variant="caption"
                          numeric
                          style={{ color: delta > 0.05 ? colors.high : delta < -0.05 ? colors.accent : colors.textFaint }}
                        >
                          {delta > 0 ? '+' : ''}{toDisplayWeight(delta, unit).toFixed(1)}
                        </Text>
                      )}
                    </View>

                    {!compareMode && <Icon name="chevronRight" size={15} color={colors.textFaint} />}
                  </View>

                  <View style={{
                    flexDirection: 'row', gap: space.lg,
                    paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border,
                  }}>
                    {[
                      { label: 'BMI', value: comp.byKey.bmi.value?.toFixed(1) ?? '—' },
                      { label: 'Fat', value: comp.byKey.bodyFatPct.value !== null ? `${comp.byKey.bodyFatPct.value.toFixed(1)}%` : '—' },
                      { label: 'Muscle', value: comp.byKey.muscleMassKg.value !== null ? `${comp.byKey.muscleMassKg.value.toFixed(1)}kg` : '—' },
                      { label: 'HR', value: m.heartRateBpm !== null ? `${m.heartRateBpm}` : '—' },
                    ].map(s => (
                      <View key={s.label} style={{ flexDirection: 'row', gap: 4, alignItems: 'baseline' }}>
                        <Text variant="micro" tone="faint">{s.label.toUpperCase()}</Text>
                        <Text variant="caption" weight="700" numeric>{s.value}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      {filtered.length === 0 && (
        <Card style={{ marginTop: space.lg }}>
          <Text variant="body" tone="muted">No readings match that search.</Text>
        </Card>
      )}

      <View style={{ marginTop: space.xl, gap: space.md }}>
        <Button
          label={`Export ${filtered.length} readings as CSV`}
          icon="download"
          variant="secondary"
          full
          loading={exporting}
          onPress={onExport}
        />
        <Button
          label="Add a reading by hand"
          icon="plus"
          variant="ghost"
          full
          onPress={() => navigation.navigate('ManualEntry')}
        />
        <Text variant="caption" tone="faint" align="center">
          Long-press any reading to delete it.
        </Text>
      </View>
    </Screen>
  );
};
