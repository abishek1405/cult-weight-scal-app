/**
 * Body-composition estimation.
 *
 * Ground rules, applied without exception:
 *   1. Every number here is traceable to a published, peer-reviewed equation
 *      that is named in the `source` field and shown in the UI.
 *   2. Where no open equation exists for this hardware, the metric is returned
 *      as `unavailable` with the reason. Nothing is fabricated to fill a card.
 *   3. Nothing is "measured" unless the scale actually transmitted it.
 *
 * Equations used
 *   Body fat %   Deurenberg P, Weststrate JA, Seidell JC. "Body mass index as a
 *                measure of body fatness: age- and sex-specific prediction
 *                formulas." Br J Nutr. 1991;65(2):105-114.
 *                BF% = 1.20*BMI + 0.23*age - 10.8*sex - 5.4   (sex: male 1, female 0)
 *                SE approximately 4.1 percentage points.
 *
 *   Muscle mass  Janssen I, Heymsfield SB, Baumgartner RN, Ross R. "Estimation of
 *                skeletal muscle mass by bioelectrical impedance analysis."
 *                J Appl Physiol. 2000;89(2):465-471.
 *                SMM = 0.401*(height_cm^2 / R) + 3.825*sex - 0.071*age + 5.102
 *                R in ohms, sex: male 1, female 0. SE approximately 2.7 kg.
 *                This is the only metric that consumes the scale's impedance.
 *
 *   Body water   Watson PE, Watson ID, Batt RD. "Total body water volumes for
 *                adult males and females estimated from simple anthropometric
 *                measurements." Am J Clin Nutr. 1980;33(1):27-39.
 *                Male:   TBW = 2.447 - 0.09516*age + 0.1074*height_cm + 0.3362*weight_kg
 *                Female: TBW = -2.097 + 0.1069*height_cm + 0.2466*weight_kg
 *
 *   BMR          Mifflin MD, St Jeor ST, et al. "A new predictive equation for
 *                resting energy expenditure in healthy individuals."
 *                Am J Clin Nutr. 1990;51(2):241-247.
 *                Male:   10*kg + 6.25*cm - 5*age + 5
 *                Female: 10*kg + 6.25*cm - 5*age - 161
 */

import { METRICS } from '../../constants/metrics';
import type {
  Measurement,
  MetricBand,
  MetricKey,
  MetricResult,
  Sex,
} from '../../types';
import { round } from '../../utils/format';

const SRC = {
  measured: 'Measured by the scale',
  arithmetic: 'Exact calculation',
  deurenberg: 'Deurenberg 1991 (±4.1 pp)',
  janssen: 'Janssen 2000, uses measured impedance (±2.7 kg)',
  watson: 'Watson 1980',
  mifflin: 'Mifflin-St Jeor 1990',
  convention: 'BMI 22 reference',
  derived: 'Derived from the estimates above',
} as const;

const UNAVAILABLE_REASON: Partial<Record<MetricKey, string>> = {
  visceralFat: 'No published equation for foot-to-foot impedance',
  boneMassKg: 'Requires DXA or a proprietary vendor model',
  proteinPct: 'Requires bone mineral content, which this scale cannot measure',
  subcutaneousFatPct: 'Requires imaging or a proprietary vendor model',
};

const sexFactor = (sex: Sex) => (sex === 'male' ? 1 : 0);

// --------------------------------------------------------------- primitives

export const calcBmi = (weightKg: number, heightCm: number): number | null => {
  if (!(heightCm > 0) || !(weightKg > 0)) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
};

export const calcBodyFatPct = (bmi: number, ageYears: number, sex: Sex): number =>
  1.2 * bmi + 0.23 * ageYears - 10.8 * sexFactor(sex) - 5.4;

export const calcSkeletalMuscleMass = (
  heightCm: number,
  resistanceOhm: number,
  ageYears: number,
  sex: Sex,
): number | null => {
  if (!(resistanceOhm > 0)) return null;
  return (
    0.401 * ((heightCm * heightCm) / resistanceOhm) +
    3.825 * sexFactor(sex) -
    0.071 * ageYears +
    5.102
  );
};

export const calcTotalBodyWater = (
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number =>
  sex === 'male'
    ? 2.447 - 0.09516 * ageYears + 0.1074 * heightCm + 0.3362 * weightKg
    : -2.097 + 0.1069 * heightCm + 0.2466 * weightKg;

export const calcBmr = (
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number =>
  sex === 'male'
    ? 10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5
    : 10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161;

/** Weight at BMI 22, the midpoint of the WHO healthy band. */
export const calcStandardWeight = (heightCm: number): number => {
  const m = heightCm / 100;
  return 22 * m * m;
};

// ------------------------------------------------------------------- bands

export const bmiBand = (bmi: number): MetricBand => {
  if (bmi < 18.5) return { label: 'Underweight', tone: 'low' };
  if (bmi < 25) return { label: 'Healthy', tone: 'optimal' };
  if (bmi < 30) return { label: 'Overweight', tone: 'high' };
  if (bmi < 35) return { label: 'Obese I', tone: 'high' };
  if (bmi < 40) return { label: 'Obese II', tone: 'high' };
  return { label: 'Obese III', tone: 'high' };
};

/** ACE reference ranges for adults. */
export const bodyFatBand = (pct: number, sex: Sex): MetricBand => {
  const t = sex === 'male'
    ? { essential: 5, athletic: 13, fitness: 17, average: 25 }
    : { essential: 13, athletic: 20, fitness: 24, average: 31 };
  if (pct < t.essential) return { label: 'Below essential', tone: 'low' };
  if (pct < t.athletic) return { label: 'Athletic', tone: 'optimal' };
  if (pct < t.fitness) return { label: 'Fitness', tone: 'optimal' };
  if (pct < t.average) return { label: 'Average', tone: 'neutral' };
  return { label: 'Above average', tone: 'high' };
};

export const bodyWaterBand = (pct: number, sex: Sex): MetricBand => {
  const lo = sex === 'male' ? 50 : 45;
  const hi = sex === 'male' ? 65 : 60;
  if (pct < lo) return { label: 'Below typical', tone: 'low' };
  if (pct > hi) return { label: 'Above typical', tone: 'high' };
  return { label: 'Typical', tone: 'optimal' };
};

export const heartRateBand = (bpm: number): MetricBand => {
  if (bpm < 60) return { label: 'Low resting', tone: 'low' };
  if (bpm <= 100) return { label: 'Normal resting', tone: 'optimal' };
  return { label: 'Elevated', tone: 'high' };
};

/**
 * Nine-way body type, the same BMI x body-fat matrix consumer scales print.
 * It is a relabelling of two numbers already shown, and is marked as such.
 */
export const bodyTypeLabel = (bmi: number, bodyFatPct: number, sex: Sex): string => {
  const fat = bodyFatBand(bodyFatPct, sex).tone;
  const lean = fat === 'low' || fat === 'optimal';
  if (bmi < 18.5) return lean ? 'Lean' : 'Skinny fat';
  if (bmi < 25) return lean ? 'Balanced muscular' : 'Balanced';
  if (bmi < 30) return lean ? 'Solid muscular' : 'Overweight';
  return lean ? 'Heavy muscular' : 'Obese';
};

// ------------------------------------------------------------- composition

export interface ComputedComposition {
  byKey: Record<MetricKey, MetricResult>;
  list: MetricResult[];
  /** True when the scale supplied a usable impedance for this reading. */
  impedanceUsed: boolean;
}

const make = (
  key: MetricKey,
  value: number | null,
  provenance: MetricResult['provenance'],
  source: string,
  band?: MetricBand | null,
  text?: string | null,
): MetricResult => ({
  key,
  value: value !== null && Number.isFinite(value) ? round(value, METRICS[key].decimals) : null,
  text: text ?? null,
  unit: METRICS[key].unit,
  provenance: value === null && provenance !== 'unavailable' ? 'unavailable' : provenance,
  source,
  band: band ?? null,
});

/**
 * Turn a stored measurement into the full metric set.
 *
 * Only `weightKg`, `impedanceOhm` and `heartRateBpm` come from the device; the
 * profile snapshot carried on the measurement supplies age, sex and height so
 * old readings stay reproducible after a profile edit.
 */
export function computeComposition(m: Measurement): ComputedComposition {
  const { weightKg, heightCm, ageYears, sex, impedanceOhm, heartRateBpm } = m;

  const bmi = calcBmi(weightKg, heightCm);
  const bodyFatPct = bmi !== null ? clampPct(calcBodyFatPct(bmi, ageYears, sex)) : null;
  const fatMassKg = bodyFatPct !== null ? (weightKg * bodyFatPct) / 100 : null;
  const leanBodyMassKg = fatMassKg !== null ? weightKg - fatMassKg : null;

  const impedanceUsable = impedanceOhm !== null && impedanceOhm > 0;
  const muscleMassKg = impedanceUsable
    ? calcSkeletalMuscleMass(heightCm, impedanceOhm as number, ageYears, sex)
    : null;

  const bodyWaterKg = calcTotalBodyWater(weightKg, heightCm, ageYears, sex);
  const bodyWaterPct = weightKg > 0 ? (bodyWaterKg / weightKg) * 100 : null;
  const bmr = calcBmr(weightKg, heightCm, ageYears, sex);
  const standardWeightKg = calcStandardWeight(heightCm);
  const obesityPct = standardWeightKg > 0
    ? ((weightKg - standardWeightKg) / standardWeightKg) * 100
    : null;

  const results: MetricResult[] = [
    make('weight', weightKg, 'measured', SRC.measured),
    make('bmi', bmi, 'calculated', SRC.arithmetic, bmi !== null ? bmiBand(bmi) : null),
    make('bodyFatPct', bodyFatPct, 'estimated', SRC.deurenberg,
      bodyFatPct !== null ? bodyFatBand(bodyFatPct, sex) : null),
    make('fatMassKg', fatMassKg, 'estimated', SRC.derived),
    make('leanBodyMassKg', leanBodyMassKg, 'estimated', SRC.derived),

    muscleMassKg !== null
      ? make('muscleMassKg', muscleMassKg, 'estimated', SRC.janssen)
      : make('muscleMassKg', null, 'unavailable',
          'Needs a bioimpedance reading - stand barefoot on the electrodes'),

    make('bodyWaterPct', bodyWaterPct, 'estimated', SRC.watson,
      bodyWaterPct !== null ? bodyWaterBand(bodyWaterPct, sex) : null),
    make('bodyWaterKg', bodyWaterKg, 'estimated', SRC.watson),
    make('bmr', bmr, 'estimated', SRC.mifflin),
    make('standardWeightKg', standardWeightKg, 'calculated', SRC.convention),
    make('obesityPct', obesityPct, 'calculated', SRC.arithmetic),

    heartRateBpm !== null
      ? make('heartRate', heartRateBpm, 'measured', SRC.measured, heartRateBand(heartRateBpm))
      : make('heartRate', null, 'unavailable', 'The scale did not report a heart rate for this reading'),

    impedanceUsable
      ? make('impedance', impedanceOhm, 'measured', SRC.measured)
      : make('impedance', null, 'unavailable', 'No impedance in this reading'),

    bmi !== null && bodyFatPct !== null
      ? make('bodyType', null, 'calculated', 'From BMI and estimated body fat', null,
          bodyTypeLabel(bmi, bodyFatPct, sex))
      : make('bodyType', null, 'unavailable', 'Needs BMI and a body-fat estimate'),
  ];

  // Metrics this hardware genuinely cannot support.
  (['visceralFat', 'boneMassKg', 'proteinPct', 'subcutaneousFatPct'] as MetricKey[]).forEach(key => {
    results.push(make(key, null, 'unavailable', UNAVAILABLE_REASON[key] ?? 'Not supported by this scale'));
  });

  const byKey = results.reduce((acc, r) => {
    acc[r.key] = r;
    return acc;
  }, {} as Record<MetricKey, MetricResult>);

  return { byKey, list: results, impedanceUsed: impedanceUsable };
}

const clampPct = (v: number) => Math.min(75, Math.max(2, v));

/** Convenience: the one number the dashboard leads with. */
export const compositionFor = (m: Measurement | null): ComputedComposition | null =>
  m ? computeComposition(m) : null;
