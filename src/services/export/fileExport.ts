import { NativeModules, Platform, Share } from 'react-native';

interface SmartScaleFilesModule {
  /** Writes text into the public Downloads collection, returns a content:// URI. */
  saveToDownloads(fileName: string, mimeType: string, content: string): Promise<string>;
  /** Writes into the app cache and returns a content:// URI usable by other apps. */
  saveToCache(fileName: string, mimeType: string, content: string): Promise<string>;
}

const native = (NativeModules as { SmartScaleFiles?: SmartScaleFilesModule }).SmartScaleFiles;

export type ExportOutcome =
  | { ok: true; location: string; shared: boolean }
  | { ok: false; error: string };

/**
 * Save a text document to the device.
 *
 * Uses the app's own Kotlin module, which writes through MediaStore on
 * Android 10+ so no storage permission is needed. If the module is somehow
 * unavailable, falls back to the share sheet so the data is never trapped.
 */
export async function exportTextFile(
  fileName: string,
  content: string,
  mimeType = 'text/csv',
): Promise<ExportOutcome> {
  if (Platform.OS === 'android' && native?.saveToDownloads) {
    try {
      const uri = await native.saveToDownloads(fileName, mimeType, content);
      return { ok: true, location: uri, shared: false };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // Fall through to sharing rather than losing the export entirely.
      try {
        await Share.share({ message: content, title: fileName });
        return { ok: true, location: 'Shared via another app', shared: true };
      } catch {
        return { ok: false, error: message };
      }
    }
  }

  try {
    await Share.share({ message: content, title: fileName });
    return { ok: true, location: 'Shared via another app', shared: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Export failed' };
  }
}

/** Share plain text (used by the Bluetooth debug log). */
export async function shareText(title: string, content: string): Promise<boolean> {
  try {
    await Share.share({ message: content, title });
    return true;
  } catch {
    return false;
  }
}

export const nativeExportAvailable = !!native?.saveToDownloads;
