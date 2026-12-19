import { create } from 'zustand';
import type { Measurement, NewMeasurement } from '../types';
import {
  deleteMeasurement,
  insertMeasurement,
  listMeasurements,
  type InsertResult,
} from '../services/database/measurements';
import { wipeMeasurements } from '../services/database/db';

interface MeasurementState {
  measurements: Measurement[];
  loading: boolean;
  error: string | null;
  /** Set when the last save was rejected as a duplicate. */
  lastDuplicate: Measurement | null;

  load: (profileId: string) => Promise<void>;
  add: (input: NewMeasurement) => Promise<InsertResult>;
  remove: (id: string) => Promise<void>;
  clearAll: (profileId: string) => Promise<number>;
  latest: () => Measurement | null;
  previous: () => Measurement | null;
}

export const useMeasurementStore = create<MeasurementState>((set, get) => ({
  measurements: [],
  loading: false,
  error: null,
  lastDuplicate: null,

  load: async profileId => {
    set({ loading: true, error: null });
    try {
      const measurements = await listMeasurements({ profileId });
      set({ measurements, loading: false });
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : 'Could not read history' });
    }
  },

  add: async input => {
    const result = await insertMeasurement(input);
    if (result.status === 'inserted') {
      set({
        measurements: [result.measurement, ...get().measurements].sort(
          (a, b) => b.timestamp - a.timestamp,
        ),
        lastDuplicate: null,
      });
    } else {
      set({ lastDuplicate: result.measurement });
    }
    return result;
  },

  remove: async id => {
    await deleteMeasurement(id);
    set({ measurements: get().measurements.filter(m => m.id !== id) });
  },

  clearAll: async profileId => {
    const n = await wipeMeasurements(profileId);
    set({ measurements: [] });
    return n;
  },

  latest: () => get().measurements[0] ?? null,
  previous: () => get().measurements[1] ?? null,
}));
