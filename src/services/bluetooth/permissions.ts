import { PermissionsAndroid, Platform } from 'react-native';

/** react-native types permission names as a closed union; borrow it. */
type AndroidPermission = Parameters<typeof PermissionsAndroid.check>[0];

export type PermissionOutcome =
  | { ok: true }
  | { ok: false; reason: 'denied' | 'never_ask_again' | 'unsupported'; missing: string[] };

/**
 * Android's Bluetooth permission model changed in API 31 (Android 12):
 *  - API 31+ : BLUETOOTH_SCAN + BLUETOOTH_CONNECT runtime permissions.
 *              BLUETOOTH_SCAN is declared with neverForLocation so no
 *              location permission is needed.
 *  - API <31 : the legacy BLUETOOTH/BLUETOOTH_ADMIN install-time permissions
 *              plus ACCESS_FINE_LOCATION at runtime, because a BLE scan could
 *              otherwise be used to infer location.
 */
export async function requestBlePermissions(): Promise<PermissionOutcome> {
  if (Platform.OS !== 'android') return { ok: true };

  const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);

  const needed: Array<AndroidPermission | undefined> =
    api >= 31
      ? [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];

  const defined = needed.filter(Boolean) as AndroidPermission[];
  if (defined.length === 0) return { ok: false, reason: 'unsupported', missing: [] };

  const result = await PermissionsAndroid.requestMultiple(defined);
  const missing = defined.filter(p => result[p] !== PermissionsAndroid.RESULTS.GRANTED);
  if (missing.length === 0) return { ok: true };

  const blocked = missing.some(p => result[p] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
  return {
    ok: false,
    reason: blocked ? 'never_ask_again' : 'denied',
    missing: missing.map(prettyName),
  };
}

export async function hasBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
  const needed: Array<AndroidPermission | undefined> =
    api >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const checks = await Promise.all(
    (needed.filter(Boolean) as AndroidPermission[]).map(p => PermissionsAndroid.check(p)),
  );
  return checks.every(Boolean);
}

const prettyName = (p: string) =>
  p.replace('android.permission.', '').replace(/_/g, ' ').toLowerCase();
