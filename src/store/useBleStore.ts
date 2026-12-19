import { create } from 'zustand';
import { State as BleAdapterState } from 'react-native-ble-plx';

import type {
  BleConnectionState,
  BleLogEntry,
  DiscoveredDevice,
  GattServiceInfo,
  LiveReading,
  MeasurementCompleteReason,
} from '../types/ble';
import { bleService, type BleFailure, type CompletedReading } from '../services/bluetooth/BleService';
import { bleLogger } from '../services/bluetooth/logger';
import { requestBlePermissions, type PermissionOutcome } from '../services/bluetooth/permissions';

interface BleState {
  connection: BleConnectionState;
  statusDetail: string | null;
  adapterState: BleAdapterState;
  scanning: boolean;

  devices: DiscoveredDevice[];
  connectedDevice: { id: string; name: string | null } | null;
  gatt: GattServiceInfo[];
  activeAdapterId: string | null;

  live: LiveReading | null;
  lastCompleted: { reading: CompletedReading; reason: MeasurementCompleteReason } | null;
  logs: BleLogEntry[];

  error: { code: string; message: string; hint?: string } | null;
  permission: PermissionOutcome | null;

  initialise: () => void;
  teardown: () => void;
  requestPermissions: () => Promise<PermissionOutcome>;
  startScan: (filterKnownOnly?: boolean) => Promise<void>;
  stopScan: () => void;
  clearDevices: () => void;
  connect: (deviceId: string, forceAdapterId?: string) => Promise<boolean>;
  disconnect: () => Promise<void>;
  finaliseMeasurement: () => void;
  consumeCompleted: () => void;
  clearError: () => void;
  clearLogs: () => void;
}

let unsubscribers: Array<() => void> = [];

export const useBleStore = create<BleState>((set, get) => ({
  connection: 'idle',
  statusDetail: null,
  adapterState: BleAdapterState.Unknown,
  scanning: false,
  devices: [],
  connectedDevice: null,
  gatt: [],
  activeAdapterId: null,
  live: null,
  lastCompleted: null,
  logs: [],
  error: null,
  permission: null,

  initialise: () => {
    if (unsubscribers.length) return;
    unsubscribers = [
      bleService.on('state', (connection, statusDetail) =>
        set({ connection, statusDetail: statusDetail ?? null, scanning: connection === 'scanning' }),
      ),
      bleService.on('adapterState', adapterState => set({ adapterState })),
      bleService.on('device', device =>
        set(state => {
          const i = state.devices.findIndex(d => d.id === device.id);
          if (i === -1) {
            return { devices: [...state.devices, device].sort(byStrength) };
          }
          const next = state.devices.slice();
          // Keep the best name we have ever seen: advertisements alternate
          // between having a local name and not.
          next[i] = {
            ...device,
            name: device.name ?? next[i].name,
            localName: device.localName ?? next[i].localName,
            adapterId: device.adapterId ?? next[i].adapterId,
            adapterLabel: device.adapterLabel ?? next[i].adapterLabel,
          };
          return { devices: next.sort(byStrength) };
        }),
      ),
      bleService.on('gatt', gatt =>
        set({ gatt, activeAdapterId: bleService.getActiveAdapter()?.id ?? null }),
      ),
      bleService.on('live', live => set({ live })),
      bleService.on('complete', (reading, reason) => set({ lastCompleted: { reading, reason } })),
      bleService.on('connectedDevice', connectedDevice =>
        set({ connectedDevice, activeAdapterId: bleService.getActiveAdapter()?.id ?? null }),
      ),
      bleService.on('error', (failure: BleFailure) =>
        set({ error: { code: failure.code, message: failure.message, hint: failure.hint } }),
      ),
      bleLogger.subscribe(logs => set({ logs: [...logs] })),
    ];
    // Prime the adapter state.
    bleService.getAdapterState().then(adapterState => set({ adapterState })).catch(() => undefined);
  },

  teardown: () => {
    unsubscribers.forEach(u => u());
    unsubscribers = [];
  },

  requestPermissions: async () => {
    const permission = await requestBlePermissions();
    set({ permission });
    if (!permission.ok) {
      set({
        error: {
          code: 'permission',
          message:
            permission.reason === 'never_ask_again'
              ? 'Bluetooth permission is permanently denied.'
              : 'SmartScale needs Bluetooth permission to find your scale.',
          hint:
            permission.reason === 'never_ask_again'
              ? 'Open Android Settings > Apps > SmartScale > Permissions and allow Nearby devices.'
              : 'Tap Allow when Android asks for Nearby devices.',
        },
      });
    }
    return permission;
  },

  startScan: async (filterKnownOnly = false) => {
    const permission = get().permission ?? (await get().requestPermissions());
    if (!permission.ok) return;
    set({ error: null, devices: [] });
    try {
      await bleService.startScan({ filterKnownOnly });
    } catch {
      /* already surfaced through the error event */
    }
  },

  stopScan: () => bleService.stopScan(),

  clearDevices: () => set({ devices: [] }),

  connect: async (deviceId, forceAdapterId) => {
    set({ error: null, live: null, lastCompleted: null });
    try {
      await bleService.connect(deviceId, forceAdapterId);
      set({ activeAdapterId: bleService.getActiveAdapter()?.id ?? null });
      return true;
    } catch {
      return false;
    }
  },

  disconnect: async () => {
    await bleService.disconnect();
    set({ live: null, gatt: [], activeAdapterId: null });
  },

  finaliseMeasurement: () => bleService.finaliseSession('manual'),
  consumeCompleted: () => set({ lastCompleted: null, live: null }),
  clearError: () => set({ error: null }),
  clearLogs: () => bleLogger.clear(),
}));

const byStrength = (a: DiscoveredDevice, b: DiscoveredDevice) => {
  // Recognised scales first, then by signal strength.
  if (!!a.adapterId !== !!b.adapterId) return a.adapterId ? -1 : 1;
  return (b.rssi ?? -999) - (a.rssi ?? -999);
};
