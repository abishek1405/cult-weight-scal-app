import {
  BleError,
  BleManager,
  State as BleState,
  type Characteristic,
  type Device,
  type Subscription,
} from 'react-native-ble-plx';

import type {
  AdapterSession,
  BleConnectionState,
  DiscoveredDevice,
  GattServiceInfo,
  LiveReading,
  MeasurementCompleteReason,
  ScaleAdapter,
} from '../../types/ble';
import type { Measurement } from '../../types';
import { base64ToBytes, bytesToBase64, normaliseUuid, sameUuid, toHex } from '../../utils/format';
import { adapters, captureAdapter, getAdapter, matchAdapter } from './adapters';
import { bleLogger } from './logger';

export type CompletedReading = Omit<
  Measurement,
  'id' | 'profileId' | 'ageYears' | 'sex' | 'heightCm' | 'manual'
>;

export interface BleServiceEvents {
  state: (state: BleConnectionState, detail?: string) => void;
  adapterState: (state: BleState) => void;
  device: (device: DiscoveredDevice) => void;
  gatt: (services: GattServiceInfo[]) => void;
  live: (reading: LiveReading) => void;
  complete: (reading: CompletedReading, reason: MeasurementCompleteReason) => void;
  error: (error: BleFailure) => void;
  connectedDevice: (device: { id: string; name: string | null } | null) => void;
}

export type BleFailureCode =
  | 'bluetooth_off'
  | 'unauthorized'
  | 'scan_failed'
  | 'device_not_found'
  | 'connect_timeout'
  | 'connect_failed'
  | 'no_supported_service'
  | 'subscribe_failed'
  | 'disconnected'
  | 'unknown';

export class BleFailure extends Error {
  constructor(
    public readonly code: BleFailureCode,
    message: string,
    public readonly hint?: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'BleFailure';
  }
}

const CONNECT_TIMEOUT_MS = 15_000;
const SCAN_TIMEOUT_MS = 20_000;
const RECONNECT_DELAYS_MS = [1_000, 2_000, 4_000, 8_000];

type Handlers = { [K in keyof BleServiceEvents]: Set<BleServiceEvents[K]> };

/**
 * Owns all Bluetooth transport. Knows how to scan, connect, discover GATT and
 * pump bytes; knows nothing about what those bytes mean. Protocol lives in
 * adapters, UI state lives in the store.
 */
class BleService {
  private manager: BleManager | null = null;
  private handlers: Handlers = {
    state: new Set(), adapterState: new Set(), device: new Set(), gatt: new Set(),
    live: new Set(), complete: new Set(), error: new Set(), connectedDevice: new Set(),
  };

  private scanning = false;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;

  private device: Device | null = null;
  private adapter: ScaleAdapter | null = null;
  private session: AdapterSession | null = null;
  private monitors: Subscription[] = [];
  private disconnectSub: Subscription | null = null;
  private stateSub: Subscription | null = null;

  private userInitiatedDisconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private autoReconnect = true;

  // ---------------------------------------------------------------- events

  on<K extends keyof BleServiceEvents>(event: K, fn: BleServiceEvents[K]): () => void {
    this.handlers[event].add(fn as never);
    return () => { this.handlers[event].delete(fn as never); };
  }

  private emit<K extends keyof BleServiceEvents>(event: K, ...args: Parameters<BleServiceEvents[K]>) {
    this.handlers[event].forEach(fn => {
      try { (fn as (...a: unknown[]) => void)(...args); }
      catch (e) { bleLogger.error(`Listener for "${event}" threw: ${String(e)}`); }
    });
  }

  private fail(code: BleFailureCode, message: string, hint?: string, cause?: unknown) {
    const failure = new BleFailure(code, message, hint, cause);
    bleLogger.error(`${code}: ${message}`);
    this.emit('error', failure);
    this.emit('state', 'error', message);
    return failure;
  }

  // ---------------------------------------------------------------- lifecycle

  getManager(): BleManager {
    if (!this.manager) {
      this.manager = new BleManager();
      bleLogger.info('BLE manager created');
      this.stateSub = this.manager.onStateChange(state => {
        bleLogger.info(`Adapter state: ${state}`);
        this.emit('adapterState', state);
        if (state === BleState.PoweredOff) {
          this.teardownConnection('Bluetooth was switched off');
          this.emit('state', 'disconnected', 'Bluetooth is off');
        }
      }, true);
    }
    return this.manager;
  }

  setAutoReconnect(value: boolean) { this.autoReconnect = value; }

  async getAdapterState(): Promise<BleState> {
    return this.getManager().state();
  }

  async ensurePoweredOn(): Promise<void> {
    const state = await this.getAdapterState();
    if (state === BleState.PoweredOn) return;
    if (state === BleState.Unauthorized) {
      throw this.fail('unauthorized', 'SmartScale is not allowed to use Bluetooth.',
        'Grant the Nearby devices permission in Android settings.');
    }
    throw this.fail('bluetooth_off', 'Bluetooth is turned off.', 'Switch Bluetooth on and try again.');
  }

  destroy() {
    this.stopScan();
    this.teardownConnection('Service destroyed');
    this.stateSub?.remove();
    this.stateSub = null;
    this.manager?.destroy();
    this.manager = null;
  }

  // ---------------------------------------------------------------- scanning

  isScanning() { return this.scanning; }

  async startScan(opts: { filterKnownOnly?: boolean; timeoutMs?: number } = {}) {
    await this.ensurePoweredOn();
    if (this.scanning) this.stopScan();

    const manager = this.getManager();
    this.scanning = true;
    this.emit('state', 'scanning');
    bleLogger.info(
      `Scan started (${opts.filterKnownOnly ? 'known scale services only' : 'all nearby devices'})`,
    );

    // Scanning unfiltered is deliberate by default: the Cult scale's
    // advertisement does not reliably carry its service UUID, so filtering on
    // FFF0 alone can hide it. We match in software instead.
    const serviceFilter = opts.filterKnownOnly
      ? adapters.flatMap(a => a.serviceUUIDs).filter(Boolean)
      : null;

    manager.startDeviceScan(
      serviceFilter && serviceFilter.length ? serviceFilter : null,
      { allowDuplicates: true },
      (error, device) => {
        if (error) {
          this.scanning = false;
          this.fail('scan_failed', error.message ?? 'Scan failed',
            'Check that Bluetooth and the Nearby devices permission are both enabled.', error);
          return;
        }
        if (!device) return;
        this.emit('device', this.toDiscovered(device));
      },
    );

    const timeout = opts.timeoutMs ?? SCAN_TIMEOUT_MS;
    this.scanTimer = setTimeout(() => {
      bleLogger.info(`Scan stopped automatically after ${Math.round(timeout / 1000)}s`);
      this.stopScan();
    }, timeout);
  }

  stopScan() {
    if (this.scanTimer) { clearTimeout(this.scanTimer); this.scanTimer = null; }
    if (!this.scanning) return;
    this.scanning = false;
    try { this.manager?.stopDeviceScan(); } catch { /* manager already gone */ }
    bleLogger.info('Scan stopped');
    if (!this.device) this.emit('state', 'idle');
  }

  private toDiscovered(device: Device): DiscoveredDevice {
    const serviceUUIDs = (device.serviceUUIDs ?? []).map(normaliseUuid);
    const match = matchAdapter({
      name: device.name ?? null,
      localName: device.localName ?? null,
      serviceUUIDs,
    });
    const claimed = match && match.adapter.id !== captureAdapter.id ? match : null;
    return {
      id: device.id,
      name: device.name ?? null,
      localName: device.localName ?? null,
      rssi: device.rssi ?? null,
      serviceUUIDs,
      manufacturerDataB64: device.manufacturerData ?? null,
      adapterId: claimed?.adapter.id ?? null,
      adapterLabel: claimed?.adapter.label ?? null,
      isConnectable: device.isConnectable !== false,
      lastSeen: Date.now(),
    };
  }

  // ---------------------------------------------------------------- connect

  getConnectedDeviceId(): string | null { return this.device?.id ?? null; }
  getActiveAdapter(): ScaleAdapter | null { return this.adapter; }

  /**
   * Connect, discover GATT, pick an adapter and subscribe.
   * `forceAdapterId` lets the debug screen drive a device with the capture
   * adapter even when a vendor adapter would otherwise claim it.
   */
  async connect(deviceId: string, forceAdapterId?: string): Promise<void> {
    await this.ensurePoweredOn();
    this.stopScan();
    this.cancelReconnect();
    this.userInitiatedDisconnect = false;

    const manager = this.getManager();
    this.emit('state', 'connecting');
    bleLogger.info(`Connecting to ${deviceId}`);

    let device: Device;
    try {
      device = await this.withTimeout(
        manager.connectToDevice(deviceId, { timeout: CONNECT_TIMEOUT_MS, requestMTU: 185 }),
        CONNECT_TIMEOUT_MS + 2_000,
        () => this.fail('connect_timeout', 'The scale did not respond in time.',
          'Step on the scale to wake it, then try again.'),
      );
    } catch (e) {
      if (e instanceof BleFailure) throw e;
      const msg = e instanceof BleError ? e.message : String(e);
      throw this.fail('connect_failed', `Could not connect: ${msg}`,
        'Make sure the scale is awake and not paired to another phone.', e);
    }

    this.device = device;
    this.emit('connectedDevice', { id: device.id, name: device.name ?? null });
    bleLogger.info(`Connected to ${device.name ?? device.id}`);

    this.emit('state', 'discovering');
    try {
      await device.discoverAllServicesAndCharacteristics();
    } catch (e) {
      throw this.fail('connect_failed', 'Connected, but GATT discovery failed.',
        'Toggle Bluetooth off and on, then retry.', e);
    }

    const gatt = await this.readGattTable(device);
    this.emit('gatt', gatt);

    const adapter = this.chooseAdapter(device, gatt, forceAdapterId);
    this.adapter = adapter;
    bleLogger.info(`Using adapter "${adapter.label}" (${adapter.id})`);

    this.disconnectSub = device.onDisconnected((error, d) => {
      bleLogger.warn(`Disconnected from ${d?.id ?? deviceId}${error ? `: ${error.message}` : ''}`);
      this.session?.onDisconnected();
      this.cleanupMonitors();
      this.device = null;
      this.emit('connectedDevice', null);
      this.emit('state', 'disconnected', error?.message);
      if (!this.userInitiatedDisconnect && this.autoReconnect) this.scheduleReconnect(deviceId);
    });

    await this.runHandshake(device, adapter);
    await this.subscribe(device, adapter, gatt);
    this.emit('state', 'subscribed');
  }

  private chooseAdapter(device: Device, gatt: GattServiceInfo[], forceAdapterId?: string): ScaleAdapter {
    if (forceAdapterId) {
      const forced = getAdapter(forceAdapterId);
      if (forced) return forced;
      bleLogger.warn(`Unknown adapter id "${forceAdapterId}" - falling back to auto-detection`);
    }
    // Post-connection we know the real service list, which is far more
    // reliable than the advertisement.
    const match = matchAdapter({
      name: device.name ?? null,
      localName: device.localName ?? null,
      serviceUUIDs: gatt.map(s => s.uuid),
    });
    if (match && match.adapter.id !== captureAdapter.id) return match.adapter;
    bleLogger.warn('No vendor adapter recognised this device - using raw capture mode');
    return captureAdapter;
  }

  private async readGattTable(device: Device): Promise<GattServiceInfo[]> {
    const services = await device.services();
    const out: GattServiceInfo[] = [];
    for (const service of services) {
      const chars = await service.characteristics();
      out.push({
        uuid: normaliseUuid(service.uuid),
        isPrimary: true,
        characteristics: chars.map(c => ({
          uuid: normaliseUuid(c.uuid),
          isReadable: c.isReadable,
          isWritableWithResponse: c.isWritableWithResponse,
          isWritableWithoutResponse: c.isWritableWithoutResponse,
          isNotifiable: c.isNotifiable,
          isIndicatable: c.isIndicatable,
        })),
      });
    }
    bleLogger.info(
      `GATT: ${out.length} services, ${out.reduce((n, s) => n + s.characteristics.length, 0)} characteristics`,
    );
    return out;
  }

  private async runHandshake(device: Device, adapter: ScaleAdapter) {
    for (const step of adapter.handshake) {
      const bytes = new Uint8Array(step.bytes);
      try {
        const b64 = bytesToBase64(bytes);
        if (step.withResponse) {
          await device.writeCharacteristicWithResponseForService(step.service, step.characteristic, b64);
        } else {
          await device.writeCharacteristicWithoutResponseForService(step.service, step.characteristic, b64);
        }
        bleLogger.tx(`Handshake: ${step.description}`, toHex(bytes));
      } catch (e) {
        bleLogger.warn(`Handshake step "${step.description}" failed: ${String(e)} - continuing anyway`);
      }
    }
  }

  private async subscribe(device: Device, adapter: ScaleAdapter, gatt: GattServiceInfo[]) {
    this.cleanupMonitors();

    const targets: Array<{ service: string; characteristic: string }> = [];
    if (adapter.subscribeAll) {
      for (const s of gatt) {
        for (const c of s.characteristics) {
          if (c.isNotifiable || c.isIndicatable) {
            targets.push({ service: s.uuid, characteristic: c.uuid });
          }
        }
      }
    } else {
      for (const sub of adapter.subscriptions) {
        const present = gatt.some(
          s => sameUuid(s.uuid, sub.service) &&
            s.characteristics.some(c => sameUuid(c.uuid, sub.characteristic)),
        );
        if (present) targets.push(sub);
        else bleLogger.warn(
          `Adapter wants ${sub.characteristic.slice(4, 8).toUpperCase()} on ` +
          `${sub.service.slice(4, 8).toUpperCase()} but the device does not expose it`,
        );
      }
    }

    if (targets.length === 0) {
      throw this.fail('no_supported_service',
        'This device exposes no characteristic SmartScale can listen to.',
        'Open Bluetooth Debug and connect in raw capture mode to inspect its GATT table.');
    }

    this.session = adapter.createSession(
      {
        onLog: (level, message, hex, detail) => bleLogger.log(level, message, hex, detail),
        onLive: (reading: LiveReading) => {
          this.emit('state', 'measuring');
          this.emit('live', reading);
        },
        onComplete: (reading, reason) => {
          this.emit('complete', reading as CompletedReading, reason);
        },
        onError: err => this.fail('unknown', err.message, undefined, err),
      },
      { deviceId: device.id, deviceName: device.name ?? null },
    );

    for (const target of targets) {
      try {
        const sub = device.monitorCharacteristicForService(
          target.service,
          target.characteristic,
          (error: BleError | null, char: Characteristic | null) => {
            if (error) {
              // A cancelled monitor during teardown is normal, not an error.
              if (this.userInitiatedDisconnect) return;
              bleLogger.warn(`Notification error on ${target.characteristic.slice(4, 8)}: ${error.message}`);
              return;
            }
            if (!char?.value) return;
            const bytes = base64ToBytes(char.value);
            this.session?.onPacket(normaliseUuid(char.uuid), bytes);
          },
        );
        this.monitors.push(sub);
        bleLogger.info(`Subscribed to ${target.characteristic.slice(4, 8).toUpperCase()}`);
      } catch (e) {
        bleLogger.warn(`Could not subscribe to ${target.characteristic}: ${String(e)}`);
      }
    }

    if (this.monitors.length === 0) {
      throw this.fail('subscribe_failed', 'Could not subscribe to any characteristic.',
        'Disconnect, toggle Bluetooth, and try once more.');
    }
  }

  /** Ends the current measurement with whatever has been collected. */
  finaliseSession(reason: MeasurementCompleteReason = 'manual') {
    this.session?.finalise(reason);
  }

  async disconnect() {
    this.userInitiatedDisconnect = true;
    this.cancelReconnect();
    this.teardownConnection('Disconnected by user');
    this.emit('state', 'idle');
  }

  private teardownConnection(reason: string) {
    this.cleanupMonitors();
    if (this.device) {
      bleLogger.info(`${reason}`);
      this.device.cancelConnection().catch(() => undefined);
      this.device = null;
      this.emit('connectedDevice', null);
    }
    this.adapter = null;
  }

  private cleanupMonitors() {
    this.monitors.forEach(m => { try { m.remove(); } catch { /* already removed */ } });
    this.monitors = [];
    this.disconnectSub?.remove();
    this.disconnectSub = null;
    this.session?.dispose();
    this.session = null;
  }

  // ---------------------------------------------------------------- reconnect

  private scheduleReconnect(deviceId: string) {
    if (this.reconnectAttempt >= RECONNECT_DELAYS_MS.length) {
      bleLogger.warn('Giving up on automatic reconnection');
      this.reconnectAttempt = 0;
      return;
    }
    const delay = RECONNECT_DELAYS_MS[this.reconnectAttempt++];
    bleLogger.info(`Reconnecting in ${delay / 1000}s (attempt ${this.reconnectAttempt})`);
    this.reconnectTimer = setTimeout(() => {
      this.connect(deviceId)
        .then(() => { this.reconnectAttempt = 0; })
        .catch(() => this.scheduleReconnect(deviceId));
    }, delay);
  }

  private cancelReconnect() {
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    this.reconnectAttempt = 0;
  }

  // ---------------------------------------------------------------- helpers

  private withTimeout<T>(p: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.connectTimer = setTimeout(() => reject(onTimeout()), ms);
      p.then(v => { this.clearConnectTimer(); resolve(v); })
       .catch(e => { this.clearConnectTimer(); reject(e); });
    });
  }

  private clearConnectTimer() {
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
  }
}

export const bleService = new BleService();
