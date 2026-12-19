import { CULT, CULT_BE, CULT_CF, CULT_FRAME, CULT_FRAME_LEN, CULT_SESSION } from '../../../constants/protocol';
import { readUInt16LE, sameUuid, toHex, xorChecksum } from '../../../utils/format';
import type {
  AdapterContext,
  AdapterEvents,
  AdapterSession,
  MeasurementCompleteReason,
  ScaleAdapter,
} from '../../../types/ble';

export interface CultCompositionFrame {
  kind: 'composition';
  heartRateBpm: number | null;
  weightKg: number;
  impedanceOhm: number | null;
  phase: 'live' | 'body';
  undecodedByte2: number;
  reserved: [number, number];
}

export interface CultSegmentalFrame {
  kind: 'segmental';
  packetIndex: number;
  /** Raw uint16 values; unit is ambiguous between sources, so left raw. */
  raw: number[];
}

export interface CultUnknownFrame {
  kind: 'unknown';
  marker: number;
  bytes: Uint8Array;
}

export type CultFrame = CultCompositionFrame | CultSegmentalFrame | CultUnknownFrame;

export class ChecksumError extends Error {
  constructor(public readonly expected: number, public readonly actual: number) {
    super(`XOR checksum mismatch: frame says 0x${actual.toString(16)}, computed 0x${expected.toString(16)}`);
    this.name = 'ChecksumError';
  }
}

export class FrameLengthError extends Error {
  constructor(public readonly marker: number, public readonly got: number, public readonly want: number) {
    super(`Frame 0x${marker.toString(16).toUpperCase()} should be ${want} bytes, got ${got}`);
    this.name = 'FrameLengthError';
  }
}

/**
 * Pure decoder. No BLE, no state - trivially unit-testable, and the single
 * place where Cult byte layout knowledge lives.
 *
 * Throws on malformed input so callers can log the bad packet rather than
 * silently treating garbage as a weight.
 */
export function decodeCultFrame(bytes: Uint8Array): CultFrame {
  if (bytes.length === 0) throw new FrameLengthError(0, 0, 11);
  const marker = bytes[CULT_CF.OFF_MARKER];

  if (marker === CULT_FRAME.COMPOSITION) {
    const want = CULT_FRAME_LEN[CULT_FRAME.COMPOSITION];
    if (bytes.length < want) throw new FrameLengthError(marker, bytes.length, want);

    const computed = xorChecksum(bytes, 0, CULT_CF.OFF_CHECKSUM);
    const stated = bytes[CULT_CF.OFF_CHECKSUM];
    if (computed !== stated) throw new ChecksumError(computed, stated);

    const rawWeight = readUInt16LE(bytes, CULT_CF.OFF_WEIGHT);
    const rawImpedance = readUInt16LE(bytes, CULT_CF.OFF_IMPEDANCE);
    const rawHr = bytes[CULT_CF.OFF_HEART_RATE];
    const phase = bytes[CULT_CF.OFF_PHASE] === CULT_CF.PHASE_LIVE ? 'live' : 'body';

    // Impedance is documented as 0 during the weighing phase. Values outside a
    // plausible human range are discarded rather than passed to an equation.
    const impedanceOhm =
      rawImpedance >= CULT_SESSION.MIN_PLAUSIBLE_OHM &&
      rawImpedance <= CULT_SESSION.MAX_PLAUSIBLE_OHM
        ? rawImpedance
        : null;

    // Heart rate only carries meaning once the scale enters the body phase.
    const heartRateBpm =
      phase === 'body' &&
      rawHr >= CULT_SESSION.MIN_PLAUSIBLE_BPM &&
      rawHr <= CULT_SESSION.MAX_PLAUSIBLE_BPM
        ? rawHr
        : null;

    return {
      kind: 'composition',
      heartRateBpm,
      weightKg: rawWeight / CULT_CF.WEIGHT_DIVISOR,
      impedanceOhm,
      phase,
      undecodedByte2: bytes[CULT_CF.OFF_UNDECODED],
      reserved: [bytes[CULT_CF.OFF_RESERVED], bytes[CULT_CF.OFF_RESERVED + 1]],
    };
  }

  if (marker === CULT_FRAME.SEGMENTAL) {
    const want = CULT_FRAME_LEN[CULT_FRAME.SEGMENTAL];
    if (bytes.length < want) throw new FrameLengthError(marker, bytes.length, want);
    const computed = xorChecksum(bytes, 0, CULT_BE.OFF_CHECKSUM);
    const stated = bytes[CULT_BE.OFF_CHECKSUM];
    if (computed !== stated) throw new ChecksumError(computed, stated);

    const raw: number[] = [];
    for (let i = 0; i < CULT_BE.IMPEDANCE_COUNT; i++) {
      raw.push(readUInt16LE(bytes, CULT_BE.OFF_IMPEDANCES + i * 2));
    }
    return { kind: 'segmental', packetIndex: bytes[CULT_BE.OFF_PACKET_INDEX], raw };
  }

  return { kind: 'unknown', marker, bytes };
}

/**
 * Per-connection decode state.
 *
 * Completion rules mirror occult's client.js, the only reference with a
 * working implementation:
 *   - 3 consecutive identical non-zero weights  -> weight locked
 *   - then 4 consecutive identical body-phase heart rates WITH an impedance
 *     reading                                   -> complete ("stable")
 *   - 30 s after the weight locks                -> complete ("timeout")
 *   - disconnect after the weight locked         -> complete ("disconnect")
 * Completion fires at most once.
 */
class CultSession implements AdapterSession {
  private weightRun = 0;
  private lastWeightRaw: number | null = null;
  private lockedWeightKg: number | null = null;

  private hrRun = 0;
  private lastHr: number | null = null;

  private bestImpedance: number | null = null;
  private bestHeartRate: number | null = null;

  private timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  private completed = false;
  private disposed = false;
  private frames: string[] = [];

  constructor(
    private readonly events: AdapterEvents,
    private readonly deviceId: string | null,
    private readonly deviceName: string | null,
  ) {}

  onPacket(characteristicUuid: string, bytes: Uint8Array): void {
    if (this.disposed) return;
    if (!sameUuid(characteristicUuid, CULT.NOTIFY_CHAR)) return;

    const hex = toHex(bytes);
    this.frames.push(hex);
    if (this.frames.length > 400) this.frames.shift();

    let frame: CultFrame;
    try {
      frame = decodeCultFrame(bytes);
    } catch (err) {
      const e = err as Error;
      this.events.onLog('warn', `Dropped invalid frame: ${e.message}`, hex);
      return;
    }

    if (frame.kind === 'unknown') {
      this.events.onLog(
        'rx',
        `Unrecognised frame marker 0x${frame.marker.toString(16).toUpperCase()} (${bytes.length} bytes) - captured, not decoded`,
        hex,
      );
      return;
    }

    if (frame.kind === 'segmental') {
      this.events.onLog(
        'rx',
        `Segmental impedance frame, packet ${frame.packetIndex}: raw ${frame.raw.join(', ')} (unit ambiguous in sources - not used for estimates)`,
        hex,
      );
      return;
    }

    this.handleComposition(frame, hex);
  }

  private handleComposition(frame: CultCompositionFrame, hex: string) {
    const plausible =
      frame.weightKg >= CULT_SESSION.MIN_PLAUSIBLE_KG &&
      frame.weightKg <= CULT_SESSION.MAX_PLAUSIBLE_KG;

    this.events.onLog(
      'rx',
      `${frame.phase === 'live' ? 'Weighing' : 'Body'}  ${frame.weightKg.toFixed(2)} kg` +
        (frame.impedanceOhm !== null ? `  ${frame.impedanceOhm} ohm` : '') +
        (frame.heartRateBpm !== null ? `  ${frame.heartRateBpm} bpm` : ''),
      hex,
      `byte2=0x${frame.undecodedByte2.toString(16).padStart(2, '0')} (undecoded)`,
    );

    if (frame.impedanceOhm !== null) this.bestImpedance = frame.impedanceOhm;
    if (frame.heartRateBpm !== null) this.bestHeartRate = frame.heartRateBpm;

    // --- weight lock ---
    const rawWeight = Math.round(frame.weightKg * 100);
    if (plausible) {
      if (this.lastWeightRaw === rawWeight) {
        this.weightRun += 1;
      } else {
        this.lastWeightRaw = rawWeight;
        this.weightRun = 1;
      }
      if (this.lockedWeightKg === null && this.weightRun >= CULT_SESSION.WEIGHT_LOCK_FRAMES) {
        this.lockedWeightKg = frame.weightKg;
        this.events.onLog(
          'info',
          `Weight locked at ${frame.weightKg.toFixed(2)} kg after ${CULT_SESSION.WEIGHT_LOCK_FRAMES} identical frames`,
        );
        this.startTimeout();
      }
    } else if (frame.weightKg < CULT_SESSION.MIN_PLAUSIBLE_KG) {
      this.weightRun = 0;
      this.lastWeightRaw = null;
    }

    this.events.onLive({
      weightKg: frame.weightKg,
      weightStable: this.lockedWeightKg !== null,
      impedanceOhm: this.bestImpedance,
      heartRateBpm: this.bestHeartRate,
      phase: frame.phase,
    });

    // --- heart-rate lock, only meaningful once weight has settled ---
    if (this.lockedWeightKg !== null && frame.phase === 'body' && frame.heartRateBpm !== null) {
      if (this.lastHr === frame.heartRateBpm) this.hrRun += 1;
      else {
        this.lastHr = frame.heartRateBpm;
        this.hrRun = 1;
      }
      if (this.hrRun >= CULT_SESSION.HR_LOCK_FRAMES && this.bestImpedance !== null) {
        this.complete('stable');
      }
    }
  }

  private startTimeout() {
    if (this.timeoutHandle) return;
    this.timeoutHandle = setTimeout(() => {
      this.events.onLog(
        'warn',
        `No stable body-analysis reading within ${CULT_SESSION.MEASURE_TIMEOUT_MS / 1000}s - finishing with what arrived`,
      );
      this.complete('timeout');
    }, CULT_SESSION.MEASURE_TIMEOUT_MS);
  }

  private complete(reason: MeasurementCompleteReason) {
    if (this.completed || this.disposed) return;
    if (this.lockedWeightKg === null) {
      this.events.onLog('warn', 'Session ended before a weight ever stabilised - nothing saved');
      return;
    }
    this.completed = true;
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
    this.events.onLog(
      'info',
      `Measurement complete (${reason}): ${this.lockedWeightKg.toFixed(2)} kg` +
        (this.bestImpedance !== null ? `, ${this.bestImpedance} ohm` : ', no impedance') +
        (this.bestHeartRate !== null ? `, ${this.bestHeartRate} bpm` : ', no heart rate'),
    );
    this.events.onComplete(
      {
        timestamp: Date.now(),
        weightKg: Number(this.lockedWeightKg.toFixed(2)),
        impedanceOhm: this.bestImpedance,
        heartRateBpm: this.bestHeartRate,
        deviceId: this.deviceId,
        deviceName: this.deviceName,
        adapterId: cultScaleAdapter.id,
        rawFrames: this.frames.join('\n'),
      },
      reason,
    );
  }

  onDisconnected(): void {
    this.complete('disconnect');
  }

  finalise(reason: MeasurementCompleteReason): void {
    this.complete(reason);
  }

  dispose(): void {
    this.disposed = true;
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }
}

export const cultScaleAdapter: ScaleAdapter = {
  id: 'cult-fff0',
  label: 'Cult smart scale',
  description:
    'Cult CS-BF01 and siblings. 11-byte 0xCF frames on vendor service FFF0 / characteristic FFF4. ' +
    'Transmits weight, bioimpedance and heart rate; every body-composition figure is computed on this phone.',
  serviceUUIDs: [CULT.SERVICE],
  namePrefixes: [...CULT.NAME_PREFIXES],

  match(device) {
    const names = [device.name, device.localName]
      .filter(Boolean)
      .map(n => (n as string).toLowerCase());

    // A matching vendor service in the advertisement is the strongest signal,
    // but FFF0 is a generic Chinese-module service ID, so a name match on top
    // of it is what makes us certain.
    const hasService = device.serviceUUIDs.some(u => sameUuid(u, CULT.SERVICE));
    const hasName = names.some(n => CULT.NAME_PREFIXES.some(p => n.includes(p)));

    if (hasService && hasName) return 1;
    if (hasName) return 0.85;
    if (hasService) return 0.6;
    return 0;
  },

  subscriptions: [{ service: CULT.SERVICE, characteristic: CULT.NOTIFY_CHAR }],
  handshake: [],

  createSession(events: AdapterEvents, context: AdapterContext): AdapterSession {
    return new CultSession(events, context.deviceId, context.deviceName);
  },
};
