import {
  cmToFeetInches, feetInchesToCm, formatDelta, formatHeight,
  fromDisplayWeight, kgToLb, lbToKg, toDisplayWeight,
} from '../utils/units';
import { base64ToBytes, bytesToBase64, fromHex, normaliseUuid, sameUuid, toHex, xorChecksum } from '../utils/format';
import { ageFromBirthDate } from '../utils/date';

describe('unit conversion', () => {
  it('round-trips kilograms through pounds', () => {
    expect(lbToKg(kgToLb(72.4))).toBeCloseTo(72.4, 9);
  });

  it('uses the international pound', () => {
    expect(kgToLb(1)).toBeCloseTo(2.2046226218, 8);
  });

  it('leaves kilograms untouched when kg is selected', () => {
    expect(toDisplayWeight(80, 'kg')).toBe(80);
    expect(fromDisplayWeight(80, 'kg')).toBe(80);
  });

  it('round-trips height through feet and inches', () => {
    const { feet, inches } = cmToFeetInches(180);
    expect(feet).toBe(5);
    expect(inches).toBe(11);
    expect(feetInchesToCm(feet, inches)).toBeCloseTo(180.34, 2);
  });

  it('formats height in the chosen unit', () => {
    expect(formatHeight(180, 'cm')).toBe('180 cm');
    expect(formatHeight(180, 'ft')).toBe("5' 11\"");
  });

  it('signs deltas explicitly', () => {
    expect(formatDelta(0.4, 'kg')).toBe('+0.4');
    expect(formatDelta(-1.25, 'kg')).toBe('-1.3');
    expect(formatDelta(0, 'kg')).toBe('0.0');
  });
});

describe('byte helpers', () => {
  it('round-trips hex', () => {
    const bytes = new Uint8Array([0xcf, 0x00, 0x1b, 0xa4]);
    expect(toHex(bytes)).toBe('CF 00 1B A4');
    expect(Array.from(fromHex('cf001ba4'))).toEqual(Array.from(bytes));
  });

  it('round-trips base64 without Buffer', () => {
    const bytes = new Uint8Array([0xcf, 0x48, 0x00, 0xa4, 0x1b, 0x7c, 0x01, 0x00, 0x00, 0x00, 0x11]);
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
  });

  it('computes an XOR checksum over a range', () => {
    expect(xorChecksum(new Uint8Array([0x01, 0x02, 0x03]))).toBe(0x00);
    expect(xorChecksum(new Uint8Array([0xcf, 0x01]), 0, 1)).toBe(0xcf);
  });

  it('expands short UUIDs to the Bluetooth base', () => {
    expect(normaliseUuid('fff0')).toBe('0000fff0-0000-1000-8000-00805f9b34fb');
    expect(sameUuid('FFF4', '0000fff4-0000-1000-8000-00805F9B34FB')).toBe(true);
    expect(sameUuid('fff0', 'fff4')).toBe(false);
  });
});

describe('age', () => {
  it('does not count a birthday that has not happened yet', () => {
    const birth = Date.UTC(1990, 11, 31);
    expect(ageFromBirthDate(birth, Date.UTC(2026, 5, 1))).toBe(35);
    expect(ageFromBirthDate(birth, Date.UTC(2027, 0, 1))).toBe(36);
  });
});
