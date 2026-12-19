import type { Measurement } from './index';

export type BleConnectionState =
  | 'idle'
  | 'scanning'
  | 'connecting'
  | 'discovering'
  | 'subscribed'
  | 'measuring'
  | 'disconnected'
  | 'error';

export interface DiscoveredDevice {
  id: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  /** Service UUIDs present in the advertisement, lower-cased. */
  serviceUUIDs: string[];
  manufacturerDataB64: string | null;
  /** Non-null when an adapter claims this device. */
  adapterId: string | null;
  adapterLabel: string | null;
  isConnectable: boolean;
  lastSeen: number;
}

export interface GattCharacteristicInfo {
  uuid: string;
  isReadable: boolean;
  isWritableWithResponse: boolean;
  isWritableWithoutResponse: boolean;
  isNotifiable: boolean;
  isIndicatable: boolean;
}

export interface GattServiceInfo {
  uuid: string;
  isPrimary: boolean;
  characteristics: GattCharacteristicInfo[];
}

export type BleLogLevel = 'info' | 'rx' | 'tx' | 'warn' | 'error';

export interface BleLogEntry {
  id: number;
  at: number;
  level: BleLogLevel;
  message: string;
  /** Uppercase hex, space separated, when the entry carries a packet. */
  hex?: string;
  detail?: string;
}

/** Live reading pushed by an adapter while the user is standing on the scale. */
export interface LiveReading {
  weightKg: number;
  /** True once the adapter is confident the weight has settled. */
  weightStable: boolean;
  impedanceOhm: number | null;
  heartRateBpm: number | null;
  /** Vendor phase byte or equivalent, for the debug screen. */
  phase: string | null;
}

export type MeasurementCompleteReason =
  | 'stable'
  | 'timeout'
  | 'disconnect'
  | 'manual';

export interface AdapterEvents {
  onLog: (level: BleLogLevel, message: string, hex?: string, detail?: string) => void;
  onLive: (reading: LiveReading) => void;
  onComplete: (
    result: Omit<Measurement, 'id' | 'profileId' | 'ageYears' | 'sex' | 'heightCm' | 'manual'>,
    reason: MeasurementCompleteReason,
  ) => void;
  onError: (error: Error) => void;
}

/**
 * A scale adapter owns one vendor protocol. The BLE transport (scanning,
 * connecting, MTU, notifications) lives in BleService; adapters only ever see
 * bytes. Adding a new scale model means adding one file here.
 */
export interface ScaleAdapter {
  readonly id: string;
  readonly label: string;
  /** Human readable description shown in the debug screen. */
  readonly description: string;
  /** Service UUIDs worth filtering advertisements on. */
  readonly serviceUUIDs: string[];
  /** Advertised-name substrings that identify the device, case-insensitive. */
  readonly namePrefixes: string[];
  /**
   * Confidence that this adapter can drive the given advertisement.
   * 0 = no, 1 = certain. The highest scorer wins.
   */
  match(device: {
    name: string | null;
    localName: string | null;
    serviceUUIDs: string[];
  }): number;
  /** Characteristics the transport must subscribe to, in order. */
  readonly subscriptions: Array<{ service: string; characteristic: string }>;
  /**
   * When true the transport subscribes to every notifiable characteristic it
   * discovers. Used by the capture adapter during protocol investigation.
   */
  readonly subscribeAll?: boolean;
  /** Capture-only adapters never produce a saveable measurement. */
  readonly diagnosticOnly?: boolean;
  /** Optional bytes written on connect. Empty for scales needing no handshake. */
  readonly handshake: Array<{
    service: string;
    characteristic: string;
    bytes: number[];
    withResponse: boolean;
    description: string;
  }>;
  /** Fresh per-session decoder state. */
  createSession(events: AdapterEvents, context: AdapterContext): AdapterSession;
}

export interface AdapterContext {
  deviceId: string | null;
  deviceName: string | null;
}

export interface AdapterSession {
  /** Feed one notification payload. */
  onPacket(characteristicUuid: string, bytes: Uint8Array): void;
  /** Called when the transport drops; adapter may emit a final result. */
  onDisconnected(): void;
  /** Force completion with whatever has been gathered so far. */
  finalise(reason: MeasurementCompleteReason): void;
  dispose(): void;
}
