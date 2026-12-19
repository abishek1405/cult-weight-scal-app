import { open, type DB } from '@op-engineering/op-sqlite';

export const DB_NAME = 'smartscale.db';

export class DatabaseError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'DatabaseError';
  }
}

let db: DB | null = null;

/**
 * Migrations are append-only. Each entry is applied once, in order, inside a
 * transaction, and `user_version` records how far we have got.
 */
const MIGRATIONS: Array<{ version: number; up: string[] }> = [
  {
    version: 1,
    up: [
      `CREATE TABLE IF NOT EXISTS profiles (
        id             TEXT PRIMARY KEY NOT NULL,
        name           TEXT NOT NULL,
        sex            TEXT NOT NULL CHECK (sex IN ('male','female')),
        birth_date     INTEGER NOT NULL,
        height_cm      REAL NOT NULL,
        activity_level TEXT NOT NULL,
        goal           TEXT,
        goal_weight_kg REAL,
        photo_uri      TEXT,
        created_at     INTEGER NOT NULL,
        updated_at     INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS measurements (
        id             TEXT PRIMARY KEY NOT NULL,
        profile_id     TEXT NOT NULL,
        timestamp      INTEGER NOT NULL,
        weight_kg      REAL NOT NULL,
        impedance_ohm  INTEGER,
        heart_rate_bpm INTEGER,
        device_id      TEXT,
        device_name    TEXT,
        adapter_id     TEXT NOT NULL,
        raw_frames     TEXT,
        manual         INTEGER NOT NULL DEFAULT 0,
        age_years      INTEGER NOT NULL,
        sex            TEXT NOT NULL,
        height_cm      REAL NOT NULL,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_measurements_profile_ts
         ON measurements (profile_id, timestamp DESC);`,
      `CREATE TABLE IF NOT EXISTS app_settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );`,
    ],
  },
];

export function getDb(): DB {
  if (db) return db;
  try {
    db = open({ name: DB_NAME });
    db.executeSync('PRAGMA journal_mode = WAL;');
    db.executeSync('PRAGMA foreign_keys = ON;');
    return db;
  } catch (e) {
    throw new DatabaseError('Could not open the local database.', e);
  }
}

export async function initDatabase(): Promise<void> {
  const conn = getDb();
  try {
    const row = conn.executeSync('PRAGMA user_version;').rows[0] as
      | { user_version?: number }
      | undefined;
    let current = Number(row?.user_version ?? 0);

    for (const migration of MIGRATIONS) {
      if (migration.version <= current) continue;
      await conn.transaction(async tx => {
        for (const stmt of migration.up) await tx.execute(stmt);
      });
      conn.executeSync(`PRAGMA user_version = ${migration.version};`);
      current = migration.version;
    }
  } catch (e) {
    throw new DatabaseError('Database migration failed.', e);
  }
}

/** Typed row helper: op-sqlite hands back Record<string, Scalar>. */
export const rows = <T>(result: { rows: Array<Record<string, unknown>> }): T[] =>
  result.rows as unknown as T[];

export async function run(sql: string, params: Array<string | number | null> = []) {
  try {
    return await getDb().execute(sql, params);
  } catch (e) {
    throw new DatabaseError(`Query failed: ${sql.split('\n')[0].trim()}`, e);
  }
}

/** Destructive: used by Settings > Clear measurement history. */
export async function wipeMeasurements(profileId?: string): Promise<number> {
  const res = profileId
    ? await run('DELETE FROM measurements WHERE profile_id = ?;', [profileId])
    : await run('DELETE FROM measurements;');
  return res.rowsAffected ?? 0;
}

export async function wipeEverything(): Promise<void> {
  await getDb().transaction(async tx => {
    await tx.execute('DELETE FROM measurements;');
    await tx.execute('DELETE FROM profiles;');
    await tx.execute('DELETE FROM app_settings;');
  });
}
