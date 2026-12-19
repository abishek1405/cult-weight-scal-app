import type { MetricDescriptor, MetricKey } from '../types';

export const METRICS: Record<MetricKey, MetricDescriptor> = {
  weight: {
    key: 'weight', label: 'Weight', short: 'Weight', unit: 'kg', decimals: 1,
    description: 'Read directly from the scale load cells.',
  },
  heartRate: {
    key: 'heartRate', label: 'Heart rate', short: 'Heart', unit: 'bpm', decimals: 0,
    description:
      'Measured by the scale during the body-analysis phase, through the foot electrodes. ' +
      'Only recorded when the scale actually reports it - never inferred.',
  },
  impedance: {
    key: 'impedance', label: 'Bioimpedance', short: 'Impedance', unit: 'Ω', decimals: 0,
    description:
      'Electrical resistance of your body measured foot-to-foot. This is the one ' +
      'body-composition input the hardware provides; everything else is derived from it.',
  },
  bmi: {
    key: 'bmi', label: 'Body mass index', short: 'BMI', unit: '', decimals: 1,
    description: 'Weight divided by height squared. Exact arithmetic, not an estimate.',
  },
  bodyFatPct: {
    key: 'bodyFatPct', label: 'Body fat', short: 'Body fat', unit: '%', decimals: 1,
    description:
      'Estimated from BMI, age and sex using the Deurenberg (1991) equation. ' +
      'Standard error is about ±4 percentage points, and it reads high for muscular people.',
  },
  fatMassKg: {
    key: 'fatMassKg', label: 'Fat mass', short: 'Fat mass', unit: 'kg', decimals: 1,
    description: 'Body weight multiplied by the estimated body-fat percentage.',
  },
  muscleMassKg: {
    key: 'muscleMassKg', label: 'Skeletal muscle mass', short: 'Muscle', unit: 'kg', decimals: 1,
    description:
      'Estimated with the Janssen (2000) BIA equation, which uses the measured ' +
      'bioimpedance together with height, age and sex. Standard error about 2.7 kg.',
  },
  leanBodyMassKg: {
    key: 'leanBodyMassKg', label: 'Lean body mass', short: 'Lean mass', unit: 'kg', decimals: 1,
    description: 'Body weight minus estimated fat mass. Inherits the body-fat estimate error.',
  },
  bodyWaterPct: {
    key: 'bodyWaterPct', label: 'Body water', short: 'Water', unit: '%', decimals: 1,
    description: 'Total body water from the Watson (1980) equation, as a share of body weight.',
  },
  bodyWaterKg: {
    key: 'bodyWaterKg', label: 'Total body water', short: 'Water', unit: 'L', decimals: 1,
    description: 'Watson (1980) anthropometric estimate of total body water in litres.',
  },
  bmr: {
    key: 'bmr', label: 'Basal metabolic rate', short: 'BMR', unit: 'kcal', decimals: 0,
    description:
      'Energy burned at complete rest, from the Mifflin-St Jeor (1990) equation. ' +
      'Uses weight, height, age and sex.',
  },
  bodyType: {
    key: 'bodyType', label: 'Body type', short: 'Type', unit: '', decimals: 0,
    description:
      'A nine-way label combining the BMI band with the body-fat band. It is a ' +
      'presentation of the two numbers above, not an independent measurement.',
  },
  standardWeightKg: {
    key: 'standardWeightKg', label: 'Standard weight', short: 'Standard', unit: 'kg', decimals: 1,
    description: 'The weight that would put you at a BMI of 22, the midpoint of the healthy range.',
  },
  obesityPct: {
    key: 'obesityPct', label: 'Obesity level', short: 'Obesity', unit: '%', decimals: 1,
    description: 'How far your weight sits above or below the standard weight, in percent.',
  },
  visceralFat: {
    key: 'visceralFat', label: 'Visceral fat', short: 'Visceral', unit: '', decimals: 0,
    description:
      'Not available. Consumer scales produce a visceral-fat index from an undisclosed ' +
      'vendor algorithm. There is no published equation that takes foot-to-foot impedance, ' +
      'so SmartScale will not print a number it cannot stand behind.',
  },
  boneMassKg: {
    key: 'boneMassKg', label: 'Bone mass', short: 'Bone', unit: 'kg', decimals: 2,
    description:
      'Not available. Bone mineral content needs DXA or a proprietary vendor model; ' +
      'single-frequency foot-to-foot impedance cannot separate it from lean tissue.',
  },
  proteinPct: {
    key: 'proteinPct', label: 'Protein', short: 'Protein', unit: '%', decimals: 1,
    description:
      'Not available. Deriving protein requires bone mineral content, which this ' +
      'hardware does not provide.',
  },
  subcutaneousFatPct: {
    key: 'subcutaneousFatPct', label: 'Subcutaneous fat', short: 'Subcut.', unit: '%', decimals: 1,
    description:
      'Not available. Splitting fat into subcutaneous and visceral compartments needs ' +
      'imaging or a vendor model, not a single impedance value.',
  },
};

/** Order used on the body-composition screen. */
export const METRIC_ORDER: MetricKey[] = [
  'weight', 'bmi', 'bodyFatPct', 'muscleMassKg', 'bodyWaterPct', 'bmr',
  'leanBodyMassKg', 'fatMassKg', 'heartRate', 'impedance',
  'standardWeightKg', 'obesityPct', 'bodyType',
  'visceralFat', 'boneMassKg', 'proteinPct', 'subcutaneousFatPct',
];

/** The eight shown as cards on the dashboard. */
export const DASHBOARD_METRICS: MetricKey[] = [
  'bmi', 'bodyFatPct', 'muscleMassKg', 'visceralFat',
  'boneMassKg', 'bodyWaterPct', 'proteinPct', 'bmr',
];
