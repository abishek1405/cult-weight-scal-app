import {
  bmiBand,
  calcBmi,
  calcBmr,
  calcBodyFatPct,
  calcSkeletalMuscleMass,
  calcStandardWeight,
  calcTotalBodyWater,
  computeComposition,
} from '../services/analytics/bodyComposition';
import type { Measurement } from '../types';

const baseMeasurement = (over: Partial<Measurement> = {}): Measurement => ({
  id: 'm1',
  profileId: 'p1',
  timestamp: Date.UTC(2026, 0, 15),
  weightKg: 80,
  impedanceOhm: 450,
  heartRateBpm: 72,
  deviceId: 'AA:BB',
  deviceName: 'Cult',
  adapterId: 'cult-fff0',
  rawFrames: null,
  manual: false,
  ageYears: 30,
  sex: 'male',
  heightCm: 180,
  ...over,
});

describe('published equations', () => {
  it('BMI is exact arithmetic', () => {
    expect(calcBmi(80, 180)).toBeCloseTo(24.691, 3);
    expect(calcBmi(0, 180)).toBeNull();
    expect(calcBmi(80, 0)).toBeNull();
  });

  it('Deurenberg 1991 body fat matches a hand calculation', () => {
    // 1.20*24.6914 + 0.23*30 - 10.8*1 - 5.4
    const bmi = calcBmi(80, 180) as number;
    expect(calcBodyFatPct(bmi, 30, 'male')).toBeCloseTo(1.2 * bmi + 6.9 - 10.8 - 5.4, 6);
    // the female variant drops the -10.8 term
    expect(calcBodyFatPct(bmi, 30, 'female') - calcBodyFatPct(bmi, 30, 'male')).toBeCloseTo(10.8, 6);
  });

  it('Janssen 2000 muscle mass uses height squared over resistance', () => {
    const smm = calcSkeletalMuscleMass(180, 450, 30, 'male') as number;
    const expected = 0.401 * ((180 * 180) / 450) + 3.825 * 1 - 0.071 * 30 + 5.102;
    expect(smm).toBeCloseTo(expected, 6);
    expect(smm).toBeGreaterThan(20);
    expect(smm).toBeLessThan(60);
  });

  it('Janssen returns null without a resistance reading', () => {
    expect(calcSkeletalMuscleMass(180, 0, 30, 'male')).toBeNull();
  });

  it('Watson 1980 total body water is sex-specific', () => {
    const male = calcTotalBodyWater(80, 180, 30, 'male');
    const female = calcTotalBodyWater(80, 180, 30, 'female');
    expect(male).toBeCloseTo(2.447 - 0.09516 * 30 + 0.1074 * 180 + 0.3362 * 80, 6);
    expect(female).toBeCloseTo(-2.097 + 0.1069 * 180 + 0.2466 * 80, 6);
    expect(male).toBeGreaterThan(female);
  });

  it('Mifflin-St Jeor BMR differs by exactly 166 kcal between sexes', () => {
    expect(calcBmr(80, 180, 30, 'male')).toBeCloseTo(10 * 80 + 6.25 * 180 - 5 * 30 + 5, 6);
    expect(calcBmr(80, 180, 30, 'male') - calcBmr(80, 180, 30, 'female')).toBeCloseTo(166, 6);
  });

  it('standard weight is the BMI 22 reference', () => {
    expect(calcStandardWeight(180)).toBeCloseTo(22 * 1.8 * 1.8, 6);
  });

  it('BMI bands follow the WHO cut-offs', () => {
    expect(bmiBand(17).label).toBe('Underweight');
    expect(bmiBand(22).label).toBe('Healthy');
    expect(bmiBand(27).label).toBe('Overweight');
    expect(bmiBand(32).label).toBe('Obese I');
    expect(bmiBand(45).label).toBe('Obese III');
  });
});

describe('computeComposition provenance', () => {
  it('labels weight and heart rate as measured, BMI as calculated', () => {
    const c = computeComposition(baseMeasurement());
    expect(c.byKey.weight.provenance).toBe('measured');
    expect(c.byKey.heartRate.provenance).toBe('measured');
    expect(c.byKey.impedance.provenance).toBe('measured');
    expect(c.byKey.bmi.provenance).toBe('calculated');
    expect(c.byKey.standardWeightKg.provenance).toBe('calculated');
  });

  it('labels regression outputs as estimated and cites them', () => {
    const c = computeComposition(baseMeasurement());
    expect(c.byKey.bodyFatPct.provenance).toBe('estimated');
    expect(c.byKey.bodyFatPct.source).toMatch(/Deurenberg/);
    expect(c.byKey.muscleMassKg.source).toMatch(/Janssen/);
    expect(c.byKey.bodyWaterPct.source).toMatch(/Watson/);
    expect(c.byKey.bmr.source).toMatch(/Mifflin/);
  });

  it('never invents the four metrics this hardware cannot measure', () => {
    const c = computeComposition(baseMeasurement());
    for (const key of ['visceralFat', 'boneMassKg', 'proteinPct', 'subcutaneousFatPct'] as const) {
      expect(c.byKey[key].provenance).toBe('unavailable');
      expect(c.byKey[key].value).toBeNull();
      expect(c.byKey[key].source.length).toBeGreaterThan(0);
    }
  });

  it('marks heart rate unavailable when the scale sent none', () => {
    const c = computeComposition(baseMeasurement({ heartRateBpm: null }));
    expect(c.byKey.heartRate.provenance).toBe('unavailable');
    expect(c.byKey.heartRate.value).toBeNull();
  });

  it('marks muscle mass unavailable without impedance, but still gives BMI', () => {
    const c = computeComposition(baseMeasurement({ impedanceOhm: null }));
    expect(c.impedanceUsed).toBe(false);
    expect(c.byKey.muscleMassKg.provenance).toBe('unavailable');
    expect(c.byKey.muscleMassKg.value).toBeNull();
    expect(c.byKey.bmi.value).not.toBeNull();
    expect(c.byKey.bodyFatPct.value).not.toBeNull();
  });

  it('keeps fat mass and lean mass summing to body weight', () => {
    const c = computeComposition(baseMeasurement());
    const fat = c.byKey.fatMassKg.value as number;
    const lean = c.byKey.leanBodyMassKg.value as number;
    expect(fat + lean).toBeCloseTo(80, 0);
  });

  it('uses the stored profile snapshot, not current profile values', () => {
    const young = computeComposition(baseMeasurement({ ageYears: 20 }));
    const older = computeComposition(baseMeasurement({ ageYears: 60 }));
    // Deurenberg adds 0.23 points of body fat per year
    expect((older.byKey.bodyFatPct.value as number) - (young.byKey.bodyFatPct.value as number))
      .toBeCloseTo(0.23 * 40, 1);
  });
});
