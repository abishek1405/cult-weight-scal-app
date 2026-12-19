import type { HeightUnit, WeightUnit } from '../types';

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;

export const cmToInches = (cm: number) => cm / CM_PER_INCH;
export const inchesToCm = (inches: number) => inches * CM_PER_INCH;

export const toDisplayWeight = (kg: number, unit: WeightUnit) =>
  unit === 'lb' ? kgToLb(kg) : kg;

export const fromDisplayWeight = (value: number, unit: WeightUnit) =>
  unit === 'lb' ? lbToKg(value) : value;

export const weightUnitLabel = (unit: WeightUnit) => (unit === 'lb' ? 'lb' : 'kg');

/** 180 cm -> { feet: 5, inches: 11 } (inches rounded to nearest). */
export const cmToFeetInches = (cm: number) => {
  const totalInches = Math.round(cmToInches(cm));
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
};

export const feetInchesToCm = (feet: number, inches: number) =>
  inchesToCm(feet * 12 + inches);

export const formatHeight = (cm: number, unit: HeightUnit) => {
  if (unit === 'ft') {
    const { feet, inches } = cmToFeetInches(cm);
    return `${feet}' ${inches}"`;
  }
  return `${Math.round(cm)} cm`;
};

export const formatWeight = (
  kg: number | null | undefined,
  unit: WeightUnit,
  decimals = 1,
) => {
  if (kg === null || kg === undefined || !Number.isFinite(kg)) return '--';
  return toDisplayWeight(kg, unit).toFixed(decimals);
};

/** Signed delta string, e.g. "+0.4" / "-1.2" / "0.0". */
export const formatDelta = (kg: number, unit: WeightUnit, decimals = 1) => {
  const v = toDisplayWeight(kg, unit);
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';
  return `${sign}${Math.abs(v).toFixed(decimals)}`;
};
