import type { Measurement, NewMeasurement, Sex } from '../../types';
import { makeId } from '../../utils/id';
import { rows, run } from './db';

interface MeasurementRow {
  id: string;
  profile_id: string;
  timestamp: number;
  weight_kg: number;
  impedance_ohm: number | null;
  heart_rate_bpm: number | null;
  device_id: string | null;
  device_name: string | null;
  adapter_id: string;
  raw_frames: string | null;
  manual: number;
  age_years: number;
  sex: Sex;
  height_cm: number;
}

const toMeasurement = (r: MeasurementRow): Measurement => ({
  id: r.id,
  profileId: r.profile_id,
  timestamp: r.timestamp,
  weightKg: r.weight_kg,
  impedanceOhm: r.impedance_ohm,
  heartRateBpm: r.heart_rate_bpm,
  deviceId: r.device_id,
  deviceName: r.device_name,
  adapterId: r.adapter_id,
  rawFrames: r.raw_frames,
  manual: r.manual === 1,
  ageYears: r.age_years,
  sex: r.sex,
  heightCm: r.height_cm,
});

/** Two readings this close together are the same weigh-in reported twice. */
const DUPLICATE_WINDOW_MS = 90_000;
const DUPLICATE_WEIGHT_KG = 0.1;

export type InsertResult =
  | { status: 'inserted'; measurement: Measurement }
  | { status: 'duplicate'; measurement: Measurement };

export async function insertMeasurement(input: NewMeasurement): Promise<InsertResult> {
  const dupes = await run(
    `SELECT * FROM measurements
      WHERE profile_id = ?
        AND ABS(timestamp - ?) < ?
        AND ABS(weight_kg - ?) < ?
      ORDER BY ABS(timestamp - ?) ASC
      LIMIT 1;`,
    [
      input.profileId, input.timestamp, DUPLICATE_WINDOW_MS,
      input.weightKg, DUPLICATE_WEIGHT_KG, input.timestamp,
    ],
  );
  const existing = rows<MeasurementRow>(dupes);
  if (existing.length) {
    return { status: 'duplicate', measurement: toMeasurement(existing[0]) };
  }

  const measurement: Measurement = { ...input, id: makeId('msr') };
  await run(
    `INSERT INTO measurements
       (id, profile_id, timestamp, weight_kg, impedance_ohm, heart_rate_bpm,
        device_id, device_name, adapter_id, raw_frames, manual, age_years, sex, height_cm)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?);`,
    [
      measurement.id, measurement.profileId, measurement.timestamp, measurement.weightKg,
      measurement.impedanceOhm, measurement.heartRateBpm, measurement.deviceId,
      measurement.deviceName, measurement.adapterId, measurement.rawFrames,
      measurement.manual ? 1 : 0, measurement.ageYears, measurement.sex, measurement.heightCm,
    ],
  );
  return { status: 'inserted', measurement };
}

export interface MeasurementQuery {
  profileId: string;
  from?: number;
  to?: number;
  limit?: number;
  /** Matches device name or a formatted weight, case-insensitive. */
  search?: string;
}

export async function listMeasurements(q: MeasurementQuery): Promise<Measurement[]> {
  const clauses = ['profile_id = ?'];
  const params: Array<string | number | null> = [q.profileId];

  if (q.from !== undefined) { clauses.push('timestamp >= ?'); params.push(q.from); }
  if (q.to !== undefined) { clauses.push('timestamp <= ?'); params.push(q.to); }
  if (q.search && q.search.trim()) {
    clauses.push('(LOWER(IFNULL(device_name, \'\')) LIKE ? OR CAST(weight_kg AS TEXT) LIKE ?)');
    const like = `%${q.search.trim().toLowerCase()}%`;
    params.push(like, like);
  }

  const limit = q.limit ? ` LIMIT ${Math.max(1, Math.floor(q.limit))}` : '';
  const res = await run(
    `SELECT * FROM measurements WHERE ${clauses.join(' AND ')} ORDER BY timestamp DESC${limit};`,
    params,
  );
  return rows<MeasurementRow>(res).map(toMeasurement);
}

export async function getMeasurement(id: string): Promise<Measurement | null> {
  const res = await run('SELECT * FROM measurements WHERE id = ?;', [id]);
  const list = rows<MeasurementRow>(res);
  return list.length ? toMeasurement(list[0]) : null;
}

export async function latestMeasurement(profileId: string): Promise<Measurement | null> {
  const list = await listMeasurements({ profileId, limit: 1 });
  return list[0] ?? null;
}

export async function deleteMeasurement(id: string): Promise<void> {
  await run('DELETE FROM measurements WHERE id = ?;', [id]);
}

export async function countMeasurements(profileId: string): Promise<number> {
  const res = await run('SELECT COUNT(*) AS n FROM measurements WHERE profile_id = ?;', [profileId]);
  const r = rows<{ n: number }>(res);
  return r.length ? Number(r[0].n) : 0;
}
