import { SIG } from '../../../constants/protocol';
import { readUInt16LE, sameUuid, toHex } from '../../../utils/format';
import { KG_PER_LB } from '../../../utils/units';
import type {
  AdapterContext,
  AdapterEvents,
  AdapterSession,
  MeasurementCompleteReason,
  ScaleAdapter,
} from '../../../types/ble';

/**
 * Bluetooth SIG Weight Scale (0x181D) + Body Composition (0x181B) profiles.
 *
 * Implemented straight from the assigned-numbers specification:
 *   Weight Measurement (0x2A9D)
 *     flags.bit0 0 = SI (kg, resolution 0.005), 1 = Imperial (lb, 0.01)
 *     flags.bit1 time stamp present, bit2 user id present, bit3 BMI+height present
 *   Body Composition Measurement (0x2A9C)
 *     uint16 flags, then body fat % (0.1 %), then the optional fields in
 *     flag-bit order. Mass fields are 0.005 kg / 0.01 lb, impedance 0.1 ohm.
 *
 * Most cheap body-fat scales do NOT implement these. This adapter exists so
 * that a standards-compliant scale works with no extra code, and so the app is
 * not hard-wired to one vendor.
 */

export interface StandardReading {
  weightKg: number | null;
  bmi: number | null;
  heightM: number | null;
  bodyFatPct: number | null;
  basalMetabolismKJ: number | null;
  musclePct: number | null;
  muscleMassKg: number | null;
  fatFreeMassKg: number | null;
  softLeanMassKg: number | null;
  bodyWaterMassKg: number | null;
  impedanceOhm: number | null;
  timestamp: number | null;
  userId: number | null;
}

const LB_TO_KG = KG_PER_LB;

export function decodeWeightMeasurement(b: Uint8Array): StandardReading {
  const out: StandardReading = {
    weightKg: null, bmi: null, heightM: null, bodyFatPct: null,
    basalMetabolismKJ: null, musclePct: null, muscleMassKg: null,
    fatFreeMassKg: null, softLeanMassKg: null, bodyWaterMassKg: null,
    impedanceOhm: null, timestamp: null, userId: null,
  };
  if (b.length < 3) return out;
  const flags = b[0];
  const imperial = (flags & 0x01) !== 0;
  let i = 1;

  const rawWeight = readUInt16LE(b, i); i += 2;
  out.weightKg = imperial ? rawWeight * 0.01 * LB_TO_KG : rawWeight * 0.005;

  if (flags & 0x02) { out.timestamp = decodeSigTimestamp(b, i); i += 7; }
  if (flags & 0x04) { out.userId = b[i]; i += 1; }
  if (flags & 0x08) {
    out.bmi = readUInt16LE(b, i) * 0.1; i += 2;
    const rawHeight = readUInt16LE(b, i); i += 2;
    out.heightM = imperial ? rawHeight * 0.1 * 0.0254 : rawHeight * 0.001;
  }
  return out;
}

export function decodeBodyComposition(b: Uint8Array): StandardReading {
  const out: StandardReading = {
    weightKg: null, bmi: null, heightM: null, bodyFatPct: null,
    basalMetabolismKJ: null, musclePct: null, muscleMassKg: null,
    fatFreeMassKg: null, softLeanMassKg: null, bodyWaterMassKg: null,
    impedanceOhm: null, timestamp: null, userId: null,
  };
  if (b.length < 4) return out;
  const flags = readUInt16LE(b, 0);
  const imperial = (flags & 0x0001) !== 0;
  const mass = (raw: number) => (imperial ? raw * 0.01 * LB_TO_KG : raw * 0.005);
  let i = 2;

  const rawFat = readUInt16LE(b, i); i += 2;
  out.bodyFatPct = rawFat === 0xffff ? null : rawFat * 0.1;

  const take = (bit: number, len: number, fn: (raw: number) => void) => {
    if (!(flags & bit)) return;
    if (i + len > b.length) return;
    fn(len === 1 ? b[i] : readUInt16LE(b, i));
    i += len;
  };

  if (flags & 0x0002) { out.timestamp = decodeSigTimestamp(b, i); i += 7; }
  take(0x0004, 1, r => { out.userId = r; });
  take(0x0008, 2, r => { out.basalMetabolismKJ = r; });
  take(0x0010, 2, r => { out.musclePct = r * 0.1; });
  take(0x0020, 2, r => { out.muscleMassKg = mass(r); });
  take(0x0040, 2, r => { out.fatFreeMassKg = mass(r); });
  take(0x0080, 2, r => { out.softLeanMassKg = mass(r); });
  take(0x0100, 2, r => { out.bodyWaterMassKg = mass(r); });
  take(0x0200, 2, r => { out.impedanceOhm = r * 0.1; });
  take(0x0400, 2, r => { out.weightKg = mass(r); });
  take(0x0800, 2, r => {
    out.heightM = imperial ? r * 0.1 * 0.0254 : r * 0.001;
  });
  return out;
}

/** SIG date-time: uint16 year, then month, day, hour, minute, second. */
function decodeSigTimestamp(b: Uint8Array, i: number): number | null {
  if (i + 7 > b.length) return null;
  const year = readUInt16LE(b, i);
  if (year === 0) return null;
  return new Date(year, Math.max(0, b[i + 2] - 1), b[i + 3] || 1, b[i + 4], b[i + 5], b[i + 6]).getTime();
}

class StandardSession implements AdapterSession {
  private latest: StandardReading | null = null;
  private frames: string[] = [];
  private completed = false;
  private settle: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly events: AdapterEvents, private readonly ctx: AdapterContext) {}

  onPacket(uuid: string, bytes: Uint8Array): void {
    const hex = toHex(bytes);
    this.frames.push(hex);

    let reading: StandardReading | null = null;
    if (sameUuid(uuid, SIG.WEIGHT_MEASUREMENT_CHAR)) reading = decodeWeightMeasurement(bytes);
    else if (sameUuid(uuid, SIG.BODY_COMPOSITION_MEASUREMENT_CHAR)) reading = decodeBodyComposition(bytes);
    else return;

    this.latest = { ...(this.latest ?? reading), ...stripNulls(reading) };
    this.events.onLog(
      'rx',
      `SIG reading: ${reading.weightKg !== null ? reading.weightKg.toFixed(2) + ' kg' : 'no weight'}` +
        (reading.bodyFatPct !== null ? `, ${reading.bodyFatPct.toFixed(1)}% fat` : '') +
        (reading.impedanceOhm !== null ? `, ${reading.impedanceOhm.toFixed(1)} ohm` : ''),
      hex,
    );

    if (this.latest.weightKg !== null) {
      this.events.onLive({
        weightKg: this.latest.weightKg,
        weightStable: true,
        impedanceOhm: this.latest.impedanceOhm,
        heartRateBpm: null,
        phase: 'sig',
      });
      // A SIG scale only emits a final value, so settle briefly in case a
      // body-composition packet follows the weight packet.
      if (this.settle) clearTimeout(this.settle);
      this.settle = setTimeout(() => this.complete('stable'), 1500);
    }
  }

  private complete(reason: MeasurementCompleteReason) {
    if (this.completed || !this.latest?.weightKg) return;
    this.completed = true;
    if (this.settle) { clearTimeout(this.settle); this.settle = null; }
    this.events.onComplete(
      {
        timestamp: this.latest.timestamp ?? Date.now(),
        weightKg: Number(this.latest.weightKg.toFixed(2)),
        impedanceOhm: this.latest.impedanceOhm !== null ? Math.round(this.latest.impedanceOhm) : null,
        heartRateBpm: null,
        deviceId: this.ctx.deviceId,
        deviceName: this.ctx.deviceName,
        adapterId: standardScaleAdapter.id,
        rawFrames: this.frames.join('\n'),
      },
      reason,
    );
  }

  onDisconnected(): void { this.complete('disconnect'); }
  finalise(reason: MeasurementCompleteReason): void { this.complete(reason); }
  dispose(): void { if (this.settle) clearTimeout(this.settle); }
}

const stripNulls = (r: StandardReading): Partial<StandardReading> => {
  const out: Record<string, unknown> = {};
  (Object.keys(r) as Array<keyof StandardReading>).forEach(k => {
    if (r[k] !== null) out[k as string] = r[k];
  });
  return out as Partial<StandardReading>;
};

export const standardScaleAdapter: ScaleAdapter = {
  id: 'sig-weight-scale',
  label: 'Standard Bluetooth scale',
  description:
    'Bluetooth SIG Weight Scale (181D) and Body Composition (181B) services. ' +
    'Values arriving this way are reported by the device itself, not estimated here.',
  serviceUUIDs: [SIG.WEIGHT_SCALE_SERVICE, SIG.BODY_COMPOSITION_SERVICE],
  namePrefixes: [],

  match(device) {
    const hasWeight = device.serviceUUIDs.some(u => sameUuid(u, SIG.WEIGHT_SCALE_SERVICE));
    const hasBody = device.serviceUUIDs.some(u => sameUuid(u, SIG.BODY_COMPOSITION_SERVICE));
    if (hasWeight && hasBody) return 0.95;
    if (hasWeight || hasBody) return 0.8;
    return 0;
  },

  subscriptions: [
    { service: SIG.WEIGHT_SCALE_SERVICE, characteristic: SIG.WEIGHT_MEASUREMENT_CHAR },
    { service: SIG.BODY_COMPOSITION_SERVICE, characteristic: SIG.BODY_COMPOSITION_MEASUREMENT_CHAR },
  ],
  handshake: [],

  createSession(events, context) {
    return new StandardSession(events, context);
  },
};
