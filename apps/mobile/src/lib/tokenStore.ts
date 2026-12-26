import * as SecureStore from 'expo-secure-store';

const KEY = 'doctorone.session';

/**
 * The session token lives only in the Android keystore. If that fails, the person signs in again;
 * there is no plain-text fallback.
 */
export const tokenStore = {
  async read(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY);
    } catch {
      await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
      return null;
    }
  },
  async write(token: string): Promise<boolean> {
    try {
      await SecureStore.setItemAsync(KEY, token);
      return true;
    } catch {
      await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
      return false;
    }
  },
  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
  },
};
