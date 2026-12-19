import type { AppSettings } from '../../types';
import { rows, run } from './db';

export const DEFAULT_SETTINGS: AppSettings = {
  weightUnit: 'kg',
  heightUnit: 'cm',
  themeMode: 'dark',
  activeProfileId: null,
  lastDeviceId: null,
  lastDeviceName: null,
  autoReconnect: true,
  onboardingComplete: false,
};

export async function loadSettings(): Promise<AppSettings> {
  const res = await run('SELECT key, value FROM app_settings;');
  const map = new Map(rows<{ key: string; value: string }>(res).map(r => [r.key, r.value]));
  const read = <K extends keyof AppSettings>(key: K): AppSettings[K] => {
    const raw = map.get(key as string);
    if (raw === undefined) return DEFAULT_SETTINGS[key];
    try {
      return JSON.parse(raw) as AppSettings[K];
    } catch {
      return DEFAULT_SETTINGS[key];
    }
  };
  return {
    weightUnit: read('weightUnit'),
    heightUnit: read('heightUnit'),
    themeMode: read('themeMode'),
    activeProfileId: read('activeProfileId'),
    lastDeviceId: read('lastDeviceId'),
    lastDeviceName: read('lastDeviceName'),
    autoReconnect: read('autoReconnect'),
    onboardingComplete: read('onboardingComplete'),
  };
}

export async function saveSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
): Promise<void> {
  await run(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    [key as string, JSON.stringify(value)],
  );
}
