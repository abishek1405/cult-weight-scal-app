import type { BleLogEntry, BleLogLevel } from '../../types/ble';

type Listener = (entries: BleLogEntry[]) => void;

const MAX_ENTRIES = 600;

/**
 * Ring buffer for the Bluetooth debug screen. Deliberately outside React so
 * frames are never lost while a screen is unmounted.
 */
class BleLogger {
  private entries: BleLogEntry[] = [];
  private listeners = new Set<Listener>();
  private nextId = 1;

  log(level: BleLogLevel, message: string, hex?: string, detail?: string) {
    const entry: BleLogEntry = {
      id: this.nextId++,
      at: Date.now(),
      level,
      message,
      hex,
      detail,
    };
    this.entries = [entry, ...this.entries].slice(0, MAX_ENTRIES);
    this.emit();
    if (__DEV__) {
      const tag = `[BLE/${level}]`;
      console.log(`${tag} ${message}${hex ? `  ${hex}` : ''}`);
    }
  }

  info = (m: string, hex?: string, d?: string) => this.log('info', m, hex, d);
  rx = (m: string, hex?: string, d?: string) => this.log('rx', m, hex, d);
  tx = (m: string, hex?: string, d?: string) => this.log('tx', m, hex, d);
  warn = (m: string, hex?: string, d?: string) => this.log('warn', m, hex, d);
  error = (m: string, hex?: string, d?: string) => this.log('error', m, hex, d);

  getEntries(): BleLogEntry[] {
    return this.entries;
  }

  clear() {
    this.entries = [];
    this.emit();
  }

  /** Plain-text dump for sharing or pasting into a protocol issue. */
  toText(): string {
    return [...this.entries]
      .reverse()
      .map(e => {
        const t = new Date(e.at).toISOString().slice(11, 23);
        const hex = e.hex ? `  | ${e.hex}` : '';
        const det = e.detail ? `  | ${e.detail}` : '';
        return `${t} ${e.level.toUpperCase().padEnd(5)} ${e.message}${hex}${det}`;
      })
      .join('\n');
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.entries);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach(fn => fn(this.entries));
  }
}

export const bleLogger = new BleLogger();
