import { buildSeries, latestDelta, statsFor } from '../services/analytics/trends';
import { measurementsToCsv } from '../services/analytics/csv';
import type { Measurement } from '../types';

const DAY = 86400000;
const t0 = Date.UTC(2026, 0, 1);

const make = (dayOffset: number, weightKg: number): Measurement => ({
  id: `m${dayOffset}`,
  profileId: 'p1',
  timestamp: t0 + dayOffset * DAY,
  weightKg,
  impedanceOhm: 450,
  heartRateBpm: 70,
  deviceId: null,
  deviceName: 'Cult',
  adapterId: 'cult-fff0',
  rawFrames: null,
  manual: false,
  ageYears: 30,
  sex: 'male',
  heightCm: 180,
});

// stored newest-first, as the store keeps them
const history = [make(14, 78), make(7, 79), make(0, 80)];

describe('trends', () => {
  it('builds an oldest-first series', () => {
    const s = buildSeries(history, 'weight');
    expect(s.map(p => p.v)).toEqual([80, 79, 78]);
  });

  it('summarises a falling trend', () => {
    const stats = statsFor(buildSeries(history, 'weight'));
    expect(stats).not.toBeNull();
    if (!stats) return;
    expect(stats.first.v).toBe(80);
    expect(stats.last.v).toBe(78);
    expect(stats.delta).toBe(-2);
    expect(stats.min.v).toBe(78);
    expect(stats.max.v).toBe(80);
    expect(stats.avg).toBeCloseTo(79, 6);
    expect(stats.count).toBe(3);
    // 2 kg lost over exactly two weeks
    expect(stats.slopePerWeek).toBeCloseTo(-1, 6);
  });

  it('returns null for an empty series', () => {
    expect(statsFor([])).toBeNull();
  });

  it('reports the change between the two most recent readings', () => {
    expect(latestDelta(buildSeries(history, 'weight'))).toBe(-1);
    expect(latestDelta([])).toBeNull();
  });

  it('skips readings where a metric is unavailable', () => {
    const noImpedance = [make(0, 80), { ...make(7, 79), impedanceOhm: null }];
    expect(buildSeries(noImpedance, 'muscleMassKg')).toHaveLength(1);
  });
});

describe('CSV export', () => {
  const csv = measurementsToCsv(history, null, 'kg');
  const [header, firstRow] = csv.split('\n');

  it('names every column, with units', () => {
    expect(header).toContain('Weight (kg)');
    expect(header).toContain('Body fat (%)');
    expect(header).toContain('Visceral fat');
  });

  it('writes one row per measurement', () => {
    expect(csv.split('\n')).toHaveLength(history.length + 1);
  });

  it('leaves unavailable metrics empty instead of zero-filling them', () => {
    const headerCells = header.split(',');
    const cells = firstRow.split(',');
    const visceralIndex = headerCells.findIndex(h => h.startsWith('Visceral fat'));
    expect(visceralIndex).toBeGreaterThan(-1);
    expect(cells[visceralIndex]).toBe('');
  });

  it('exports weight in the selected unit', () => {
    const lbCsv = measurementsToCsv([make(0, 80)], null, 'lb');
    expect(lbCsv.split('\n')[1]).toContain('176.37');
  });
});
