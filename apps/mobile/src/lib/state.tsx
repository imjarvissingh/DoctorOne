import {
  ApiError,
  createApiClient,
  messages,
  type ApiClient,
  type Locale,
  type Me,
  type Messages,
  type Session,
} from '@doctorone/contracts';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiUrl } from './config';
import { tokenStore } from './tokenStore';

interface AppState {
  locale: Locale;
  t: Messages;
  switchLocale(): void;
  api: ApiClient;
  user: Me | null;
  signedIn(session: Session): Promise<boolean>;
  /** Reads the account again, after a sign-in step is completed. */
  reload(): Promise<void>;
  signOut(): Promise<void>;
}

const Context = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
  const [token, setToken] = useState<string>();
  const [user, setUser] = useState<Me | null>(null);
  const api = useMemo(
    () => createApiClient({ baseUrl: apiUrl(), ...(token ? { token } : {}) }),
    [token],
  );

  // On start, swap the stored token for a new one.
  useEffect(() => {
    void (async () => {
      const stored = await tokenStore.read();
      if (!stored) return;
      try {
        const session = await createApiClient({ baseUrl: apiUrl(), token: stored }).refresh();
        if (!(await tokenStore.write(session.token))) return;
        setToken(session.token);
        setUser(session);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await tokenStore.clear();
      }
    })();
  }, []);

  const value: AppState = {
    locale,
    t: messages[locale],
    switchLocale: () => setLocale((l) => (l === 'en' ? 'hi' : 'en')),
    api,
    user,
    async signedIn(session) {
      if (!(await tokenStore.write(session.token))) return false;
      setToken(session.token);
      setUser(session);
      return true;
    },
    async reload() {
      setUser(await api.me());
    },
    async signOut() {
      await api.logout().catch(() => undefined);
      await tokenStore.clear();
      setToken(undefined);
      setUser(null);
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppState {
  const state = useContext(Context);
  if (!state) throw new Error('AppStateProvider is missing.');
  return state;
}
