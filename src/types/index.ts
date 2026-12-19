/**
 * SmartScale - core domain types.
 * Everything that crosses a module boundary is typed here.
 */

export type Sex = 'male' | 'female';
export type WeightUnit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft';
export type ThemeMode = 'dark' | 'light' | 'system';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'athlete';

export type FitnessGoal = 'lose' | 'maintain' | 'gain' | 'recomp';

export interface UserProfile {
  id: string;
  name: string;
  sex: Sex;
  /** Date of birth as epoch ms. Age is always derived from this. */
  birthDate: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal | null;
  /** Target weight in kg, or null when no goal weight is set. */
  goalWeightKg: number | null;
  photoUri: string | null;
  createdAt: number;
  updatedAt: number;
}

/**
 * How a displayed number came to exist. This distinction is deliberate and is
 * surfaced in the UI on every single metric - see docs/BLE-PROTOCOL.md.
 *
 *  measured    - a value transmitted by the scale over BLE.
 *  calculated  - exact arithmetic on measured values (e.g. BMI).
 *  estimated   - a published regression equation; carries real error bars.
 *  unavailable - the hardware does not transmit it and no open equation exists.
 */
export type Provenance = 'measured' | 'calculated' | 'estimated' | 'unavailable';

export type MetricKey =
  | 'weight'
  | 'heartRate'
  | 'impedance'
  | 'bmi'
  | 'bodyFatPct'
  | 'fatMassKg'
  | 'muscleMassKg'
  | 'leanBodyMassKg'
  | 'bodyWaterPct'
  | 'bodyWaterKg'
  | 'bmr'
  | 'bodyType'
  | 'visceralFat'
  | 'boneMassKg'
  | 'proteinPct'
  | 'obesityPct'
  | 'subcutaneousFatPct'
  | 'standardWeightKg';

export interface MetricDescriptor {
  key: MetricKey;
  label: string;
  short: string;
  unit: string;
  /** Number of decimals to render. */
  decimals: number;
  /** Longer explanation shown on the detail screen. */
  description: string;
}

export interface MetricResult {
  key: MetricKey;
  /** null means "could not be produced for this measurement". */
  value: number | null;
  /** For categorical metrics such as body type / obesity class. */
  text: string | null;
  unit: string;
  provenance: Provenance;
  /** Citation or reason, always shown next to the value. */
  source: string;
  /** Optional qualitative band, used for colour coding. */
  band?: MetricBand | null;
}

export interface MetricBand {
  label: string;
  /** 'low' | 'optimal' | 'high' drives the accent colour. */
  tone: 'low' | 'optimal' | 'high' | 'neutral';
}

/**
 * A single weigh-in. Only raw, device-supplied facts are persisted; every
 * derived metric is recomputed on read so that improving a formula
 * retroactively improves history instead of leaving stale numbers behind.
 */
export interface Measurement {
  id: string;
  profileId: string;
  timestamp: number;

  // --- measured ---
  weightKg: number;
  impedanceOhm: number | null;
  heartRateBpm: number | null;

  // --- provenance of the reading itself ---
  deviceId: string | null;
  deviceName: string | null;
  adapterId: string;
  /** Newline separated hex frames, kept for protocol forensics. */
  rawFrames: string | null;
  /** True when the row was typed in by hand rather than read from a scale. */
  manual: boolean;

  // --- profile snapshot, so estimates stay reproducible ---
  ageYears: number;
  sex: Sex;
  heightCm: number;
}

export type NewMeasurement = Omit<Measurement, 'id'>;

export interface AppSettings {
  weightUnit: WeightUnit;
  heightUnit: HeightUnit;
  themeMode: ThemeMode;
  activeProfileId: string | null;
  lastDeviceId: string | null;
  lastDeviceName: string | null;
  autoReconnect: boolean;
  onboardingComplete: boolean;
}
