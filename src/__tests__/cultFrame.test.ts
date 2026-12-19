import {
  ChecksumError,
  FrameLengthError,
  decodeCultFrame,
} from '../services/bluetooth/adapters/CultScaleAdapter';
import { xorChecksum } from '../utils/format';

/** Build a valid 0xCF frame and append the correct XOR checksum. */
const frame = (bytes: number[]): Uint8Array => {
  const b = new Uint8Array(11);
  bytes.forEach((v, i) => { b[i] = v; });
  b[10] = xorChecksum(b, 0, 10);
  return b;
};

describe('decodeCultFrame - 0xCF composition frame', () => {
  it('decodes the worked example from the opencult protocol doc', () => {
    // CF 48 00 A4 1B 7C 01 00 00 00 xx
    const f = frame([0xcf, 0x48, 0x00, 0xa4, 0x1b, 0x7c, 0x01, 0x00, 0x00, 0x00]);
    const result = decodeCultFrame(f);

    expect(result.kind).toBe('composition');
    if (result.kind !== 'composition') return;
    expect(result.weightKg).toBeCloseTo(70.76, 2);   // 0x1BA4 = 7076 / 100
    expect(result.impedanceOhm).toBe(380);           // 0x017C
    expect(result.heartRateBpm).toBe(72);            // 0x48
    expect(result.phase).toBe('body');               // byte 9 = 0x00
  });

  it('reads weight as little-endian divided by 100', () => {
    // 0x1F40 = 8000 -> 80.00 kg
    const f = frame([0xcf, 0, 0, 0x40, 0x1f, 0, 0, 0, 0, 0x01]);
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.weightKg).toBeCloseTo(80.0, 2);
    expect(r.phase).toBe('live');
  });

  it('rejects a frame whose XOR checksum does not match', () => {
    const f = frame([0xcf, 0x48, 0, 0xa4, 0x1b, 0x7c, 0x01, 0, 0, 0]);
    f[10] = (f[10] ^ 0xff) & 0xff;
    expect(() => decodeCultFrame(f)).toThrow(ChecksumError);
  });

  it('rejects a frame that is too short', () => {
    expect(() => decodeCultFrame(new Uint8Array([0xcf, 0x00, 0x00]))).toThrow(FrameLengthError);
  });

  it('treats impedance 0 as "not measured yet" rather than 0 ohms', () => {
    const f = frame([0xcf, 0, 0, 0x40, 0x1f, 0x00, 0x00, 0, 0, 0x01]);
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.impedanceOhm).toBeNull();
  });

  it('discards impedance outside a plausible human range', () => {
    // 0x2710 = 10000 ohms, far above the 1200 ceiling
    const f = frame([0xcf, 0, 0, 0x40, 0x1f, 0x10, 0x27, 0, 0, 0x00]);
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.impedanceOhm).toBeNull();
  });

  it('ignores heart rate during the live weighing phase', () => {
    const f = frame([0xcf, 0x48, 0, 0x40, 0x1f, 0x7c, 0x01, 0, 0, 0x01]);
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.heartRateBpm).toBeNull();
  });

  it('discards an implausible heart rate even in the body phase', () => {
    const f = frame([0xcf, 0xfa, 0, 0x40, 0x1f, 0x7c, 0x01, 0, 0, 0x00]); // 250 bpm
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.heartRateBpm).toBeNull();
  });

  it('surfaces byte 2 without interpreting it', () => {
    const f = frame([0xcf, 0, 0x5a, 0x40, 0x1f, 0, 0, 0, 0, 0x01]);
    const r = decodeCultFrame(f);
    if (r.kind !== 'composition') throw new Error('wrong frame kind');
    expect(r.undecodedByte2).toBe(0x5a);
    // byte 2 must never change the decoded weight
    expect(r.weightKg).toBeCloseTo(80.0, 2);
  });
});

describe('decodeCultFrame - other markers', () => {
  it('decodes a 0xBE segmental frame into raw values', () => {
    const b = new Uint8Array(13);
    b[0] = 0xbe;
    b[1] = 0x00;
    [310, 295, 480, 260, 265].forEach((v, i) => {
      b[2 + i * 2] = v & 0xff;
      b[3 + i * 2] = (v >> 8) & 0xff;
    });
    b[12] = xorChecksum(b, 0, 12);

    const r = decodeCultFrame(b);
    expect(r.kind).toBe('segmental');
    if (r.kind !== 'segmental') return;
    expect(r.packetIndex).toBe(0);
    expect(r.raw).toEqual([310, 295, 480, 260, 265]);
  });

  it('reports an unknown marker instead of guessing at it', () => {
    const b = new Uint8Array(17);
    b[0] = 0xdf;
    const r = decodeCultFrame(b);
    expect(r.kind).toBe('unknown');
    if (r.kind !== 'unknown') return;
    expect(r.marker).toBe(0xdf);
  });
});
