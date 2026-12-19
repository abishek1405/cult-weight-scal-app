import type { ScaleAdapter } from '../../../types/ble';
import { captureAdapter } from './CaptureAdapter';
import { cultScaleAdapter } from './CultScaleAdapter';
import { standardScaleAdapter } from './StandardScaleAdapter';

/**
 * Adapter registry. Order is irrelevant - selection is by match() score - but
 * the capture adapter always scores lowest so it is only ever the fallback.
 *
 * To support another scale: add a file next to this one exporting a
 * ScaleAdapter, then add it to this array. Nothing else in the app changes.
 */
export const adapters: ScaleAdapter[] = [
  cultScaleAdapter,
  standardScaleAdapter,
  captureAdapter,
];

export const getAdapter = (id: string): ScaleAdapter | undefined =>
  adapters.find(a => a.id === id);

export interface AdapterMatch {
  adapter: ScaleAdapter;
  score: number;
}

/** Highest-scoring adapter for an advertisement, or null below the threshold. */
export const matchAdapter = (device: {
  name: string | null;
  localName: string | null;
  serviceUUIDs: string[];
}): AdapterMatch | null => {
  let best: AdapterMatch | null = null;
  for (const adapter of adapters) {
    const score = adapter.match(device);
    if (score > 0 && (!best || score > best.score)) best = { adapter, score };
  }
  return best;
};

/** Service UUIDs worth passing to the platform scan filter. */
export const allKnownServiceUUIDs = Array.from(
  new Set(adapters.flatMap(a => a.serviceUUIDs)),
);

export { captureAdapter, cultScaleAdapter, standardScaleAdapter };
