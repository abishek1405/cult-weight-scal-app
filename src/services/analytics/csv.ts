import { METRICS, METRIC_ORDER } from '../../constants/metrics';
import type { Measurement, UserProfile, WeightUnit } from '../../types';
import { formatDate, formatTime } from '../../utils/date';
import { toDisplayWeight } from '../../utils/units';
import { computeComposition } from './bodyComposition';

const escape = (v: string | number | null): string => {
  if (v === null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * One row per measurement. Unavailable metrics are left empty rather than
 * zero-filled, so a spreadsheet never implies a reading that never happened.
 */
export function measurementsToCsv(
  measurements: Measurement[],
  profile: UserProfile | null,
  weightUnit: WeightUnit,
): string {
  const metricKeys = METRIC_ORDER.filter(k => k !== 'weight');

  const header = [
    'Date', 'Time', 'ISO timestamp', 'Profile',
    `Weight (${weightUnit})`,
    ...metricKeys.map(k => {
      const d = METRICS[k];
      return d.unit ? `${d.label} (${d.unit})` : d.label;
    }),
    'Source', 'Device', 'Adapter',
  ];

  const lines = [header.map(escape).join(',')];

  for (const m of measurements) {
    const comp = computeComposition(m);
    const cells: Array<string | number | null> = [
      formatDate(m.timestamp),
      formatTime(m.timestamp),
      new Date(m.timestamp).toISOString(),
      profile?.name ?? m.profileId,
      Number(toDisplayWeight(m.weightKg, weightUnit).toFixed(2)),
    ];

    for (const key of metricKeys) {
      const r = comp.byKey[key];
      if (!r) { cells.push(null); continue; }
      if (r.text !== null) { cells.push(r.text); continue; }
      cells.push(r.value);
    }

    cells.push(m.manual ? 'Manual entry' : 'Bluetooth', m.deviceName ?? '', m.adapterId);
    lines.push(cells.map(escape).join(','));
  }

  return lines.join('\n');
}

/** A short legend so the exported file explains its own provenance. */
export function csvProvenanceNote(): string {
  const measured = ['weight', 'heartRate', 'impedance'];
  const unavailable = METRIC_ORDER.filter(k =>
    ['visceralFat', 'boneMassKg', 'proteinPct', 'subcutaneousFatPct'].includes(k),
  );
  return [
    '# SmartScale export',
    `# Generated ${new Date().toISOString()}`,
    `# Measured by the scale: ${measured.map(k => METRICS[k as never] ? METRICS[k as keyof typeof METRICS].label : k).join(', ')}`,
    '# BMI, standard weight and obesity level are exact calculations.',
    '# Body fat (Deurenberg 1991), muscle mass (Janssen 2000), body water (Watson 1980)',
    '# and BMR (Mifflin-St Jeor 1990) are published-equation estimates, not measurements.',
    `# Always empty - this hardware cannot measure them: ${unavailable.map(k => METRICS[k].label).join(', ')}`,
    '',
  ].join('\n');
}

export const csvFilename = (profile: UserProfile | null) => {
  const stamp = new Date().toISOString().slice(0, 10);
  const who = (profile?.name ?? 'smartscale').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `smartscale-${who}-${stamp}.csv`;
};
