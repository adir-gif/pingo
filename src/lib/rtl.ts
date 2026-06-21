import { I18nManager } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Forces right-to-left layout for the whole app.
 *
 * I18nManager.forceRTL only takes effect after a reload, so on the very first
 * launch we flip the flag and reload once. After that the native setting
 * persists and isRTL is already true, so this is a no-op.
 *
 * Returns true if a reload was triggered (caller should stop rendering).
 */
export async function ensureRTL(): Promise<boolean> {
  if (I18nManager.isRTL) return false;

  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);

  try {
    await Updates.reloadAsync();
    return true;
  } catch {
    // In some dev contexts reloadAsync is unavailable; RTL applies on the next
    // manual reload. We swallow the error so the app still renders.
    return false;
  }
}
