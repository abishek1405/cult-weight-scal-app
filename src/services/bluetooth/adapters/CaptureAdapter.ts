import { toHex } from '../../../utils/format';
import type {
  AdapterContext,
  AdapterEvents,
  AdapterSession,
  ScaleAdapter,
} from '../../../types/ble';

/**
 * Protocol-investigation adapter.
 *
 * Claims nothing, decodes nothing, and deliberately never completes a
 * measurement. Its job is to subscribe to every notifiable characteristic on
 * an unknown device and dump raw frames so a new scale's protocol can be
 * worked out from real captures instead of guesswork.
 */
class CaptureSession implements AdapterSession {
  private counts = new Map<string, number>();

  constructor(private readonly events: AdapterEvents, _ctx: AdapterContext) {}

  onPacket(uuid: string, bytes: Uint8Array): void {
    const n = (this.counts.get(uuid) ?? 0) + 1;
    this.counts.set(uuid, n);
    this.events.onLog(
      'rx',
      `#${n} on ${uuid.slice(4, 8).toUpperCase()}  (${bytes.length} bytes)`,
      toHex(bytes),
      describe(bytes),
    );
  }

  onDisconnected(): void {
    this.events.onLog('info', 'Capture session ended. Export the log to work out the protocol.');
  }

  finalise(): void {
    /* capture never completes a measurement, by design */
  }

  dispose(): void {
    this.counts.clear();
  }
}

/** Best-effort hints to speed up manual protocol work. Never used as data. */
function describe(b: Uint8Array): string {
  const hints: string[] = [];
  for (let i = 0; i + 1 < b.length; i++) {
    const le = b[i] | (b[i + 1] << 8);
    const kg = le / 100;
    if (kg >= 20 && kg <= 200) hints.push(`LE@${i}/100=${kg.toFixed(2)}kg?`);
  }
  let xor = 0;
  for (let i = 0; i < b.length - 1; i++) xor ^= b[i];
  if (b.length > 1 && xor === b[b.length - 1]) hints.push('trailing XOR checksum valid');
  return hints.slice(0, 4).join('  ');
}

export const captureAdapter: ScaleAdapter = {
  id: 'capture',
  label: 'Raw capture (unknown device)',
  description:
    'Subscribes to every notifiable characteristic and logs raw frames. ' +
    'Produces no measurements - it exists to discover an unknown protocol.',
  serviceUUIDs: [],
  namePrefixes: [],
  match: () => 0.01,
  subscriptions: [],
  subscribeAll: true,
  diagnosticOnly: true,
  handshake: [],
  createSession: (events: AdapterEvents, context: AdapterContext) =>
    new CaptureSession(events, context),
};
