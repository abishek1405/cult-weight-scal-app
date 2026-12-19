import type { Measurement, MetricKey, UserProfile } from '../../types';
import { startOfDay } from '../../utils/date';
import { computeComposition } from './bodyComposition';

export type RangeKey = '7d' | '30d' | '90d' | 'all';

export const RANGE_DAYS: Record<RangeKey, number | null> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  all: null,
};

export const RANGE_LABEL: Record<RangeKey, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
  all: 'All time',
};

export interface SeriesPoint {
  t: number;
  v: number;
}

export interface TrendStats {
  first: SeriesPoint;
  last: SeriesPoint;
  min: SeriesPoint;
  max: SeriesPoint;
  avg: number;
  /** last - first, in the metric's own unit. */
  delta: number;
  deltaPct: number;
  /** Least-squares gradient, expressed per week. */
  slopePerWeek: number;
  count: number;
}

export const filterByRange = (
  measurements: Measurement[],
  range: RangeKey,
  now = Date.now(),
): Measurement[] => {
  const days = RANGE_DAYS[range];
  if (days === null) return measurements;
  const cutoff = startOfDay(now) - (days - 1) * 86400000;
  return measurements.filter(m => m.timestamp >= cutoff);
};

export const filterByDates = (
  measurements: Measurement[],
  from: number | null,
  to: number | null,
): Measurement[] =>
  measurements.filter(
    m => (from === null || m.timestamp >= from) && (to === null || m.timestamp <= to),
  );

/** Metric series, oldest first, skipping readings where the metric is absent. */
export function buildSeries(measurements: Measurement[], key: MetricKey): SeriesPoint[] {
  return measurements
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(m => {
      const value = key === 'weight'
        ? m.weightKg
        : computeComposition(m).byKey[key]?.value ?? null;
      return value === null ? null : { t: m.timestamp, v: value };
    })
    .filter((p): p is SeriesPoint => p !== null);
}

export function statsFor(points: SeriesPoint[]): TrendStats | null {
  if (points.length === 0) return null;
  const first = points[0];
  const last = points[points.length - 1];
  let min = first;
  let max = first;
  let sum = 0;
  for (const p of points) {
    if (p.v < min.v) min = p;
    if (p.v > max.v) max = p;
    sum += p.v;
  }
  const avg = sum / points.length;
  const delta = last.v - first.v;

  return {
    first,
    last,
    min,
    max,
    avg,
    delta,
    deltaPct: first.v !== 0 ? (delta / first.v) * 100 : 0,
    slopePerWeek: leastSquaresPerWeek(points),
    count: points.length,
  };
}

/** Gradient of the best-fit line, scaled to units per week. */
function leastSquaresPerWeek(points: SeriesPoint[]): number {
  if (points.length < 2) return 0;
  const t0 = points[0].t;
  const WEEK = 604800000;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (const p of points) {
    const x = (p.t - t0) / WEEK;
    sx += x; sy += p.v; sxy += x * p.v; sxx += x * x;
  }
  const n = points.length;
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-9) return 0;
  return (n * sxy - sx * sy) / denom;
}

export interface Bucket {
  label: string;
  start: number;
  end: number;
  avg: number;
  count: number;
  delta: number | null;
}

/** Average per ISO week, oldest first. */
export function weeklyBuckets(points: SeriesPoint[], weeks = 8): Bucket[] {
  return bucketBy(points, 604800000, weeks, start => {
    const d = new Date(start);
    return `${d.getDate()}/${d.getMonth() + 1}`;
  });
}

export function monthlyBuckets(points: SeriesPoint[], months = 6): Bucket[] {
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const byMonth = new Map<string, SeriesPoint[]>();
  for (const p of points) {
    const d = new Date(p.t);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const list = byMonth.get(key) ?? [];
    list.push(p);
    byMonth.set(key, list);
  }
  const entries = Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-months);

  let prev: number | null = null;
  return entries.map(([key, list]) => {
    const [, m] = key.split('-').map(Number);
    const avg = list.reduce((s, p) => s + p.v, 0) / list.length;
    const bucket: Bucket = {
      label: MONTHS[m],
      start: list[0].t,
      end: list[list.length - 1].t,
      avg,
      count: list.length,
      delta: prev === null ? null : avg - prev,
    };
    prev = avg;
    return bucket;
  });
}

function bucketBy(
  points: SeriesPoint[],
  sizeMs: number,
  maxBuckets: number,
  label: (start: number) => string,
): Bucket[] {
  if (points.length === 0) return [];
  const last = points[points.length - 1].t;
  const buckets: Bucket[] = [];
  let prev: number | null = null;

  for (let i = maxBuckets - 1; i >= 0; i--) {
    const end = last - i * sizeMs;
    const start = end - sizeMs;
    const inside = points.filter(p => p.t > start && p.t <= end);
    if (inside.length === 0) continue;
    const avg = inside.reduce((s, p) => s + p.v, 0) / inside.length;
    buckets.push({
      label: label(start),
      start,
      end,
      avg,
      count: inside.length,
      delta: prev === null ? null : avg - prev,
    });
    prev = avg;
  }
  return buckets;
}

export interface GoalProgress {
  goalWeightKg: number;
  startWeightKg: number;
  currentWeightKg: number;
  /** 0..1, clamped. */
  fraction: number;
  remainingKg: number;
  achieved: boolean;
  direction: 'lose' | 'gain';
  /** Weeks to goal at the current trend, or null when the trend is flat or wrong-way. */
  weeksToGoal: number | null;
}

export function goalProgress(
  profile: UserProfile,
  series: SeriesPoint[],
): GoalProgress | null {
  if (!profile.goalWeightKg || series.length === 0) return null;
  const startWeightKg = series[0].v;
  const currentWeightKg = series[series.length - 1].v;
  const goalWeightKg = profile.goalWeightKg;

  const total = goalWeightKg - startWeightKg;
  const done = currentWeightKg - startWeightKg;
  const fraction = Math.abs(total) < 0.01 ? 1 : Math.min(1, Math.max(0, done / total));
  const remainingKg = goalWeightKg - currentWeightKg;
  const slope = leastSquaresPerWeek(series);

  let weeksToGoal: number | null = null;
  if (Math.abs(slope) > 0.01 && Math.sign(slope) === Math.sign(remainingKg)) {
    weeksToGoal = Math.abs(remainingKg / slope);
  }

  return {
    goalWeightKg,
    startWeightKg,
    currentWeightKg,
    fraction,
    remainingKg,
    achieved: Math.abs(remainingKg) < 0.3,
    direction: total < 0 ? 'lose' : 'gain',
    weeksToGoal,
  };
}

/** Difference between the two most recent readings of a metric. */
export function latestDelta(points: SeriesPoint[]): number | null {
  if (points.length < 2) return null;
  return points[points.length - 1].v - points[points.length - 2].v;
}
