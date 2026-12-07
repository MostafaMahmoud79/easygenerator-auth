import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, authApi } from '../api/client';
import type { PublicUser, SignInPayload, SignUpPayload } from '../api/types';
import { AuthContext } from './auth-context';
import { readTokenExpiry } from './token';
import type { AuthContextValue, AuthStatus } from './auth-context';

const TOKEN_STORAGE_KEY = 'easygenerator.auth.token';

/** setTimeout cannot wait longer than this (about 24.8 days). */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

function isExpired(token: string): boolean {
  const expiresAt = readTokenExpiry(token);
  return expiresAt !== null && expiresAt <= Date.now();
}

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the session
    // then simply does not survive a reload.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readStoredToken);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(token ? 'loading' : 'anonymous');
  const [sessionEnded, setSessionEnded] = useState(false);

  /** Drops the local session. `ended` marks it as ended by the server, not by the user. */
  const clearSession = useCallback((ended: boolean) => {
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    setStatus('anonymous');
    if (ended) setSessionEnded(true);
  }, []);

  // Set right after a successful sign-in/sign-up so the session check below
  // does not immediately re-fetch the profile it already has.
  const freshlyAuthenticatedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setStatus('anonymous');
      return;
    }

    // A token that has already expired is not worth a round trip.
    if (isExpired(token)) {
      clearSession(true);
      return;
    }

    if (freshlyAuthenticatedToken.current === token) {
      freshlyAuthenticatedToken.current = null;
      return;
    }

    let active = true;
    const controller = new AbortController();

    authApi
      .me(token, controller.signal)
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setStatus('authenticated');
        setSessionEnded(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;

        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          // The token expired or was revoked on the server.
          clearSession(true);
          return;
        }
        setUser(null);
        setStatus('anonymous');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [token, clearSession]);

  // End the session in the browser at the moment the server starts rejecting
  // the token, instead of leaving a dead session on screen until the next call.
  useEffect(() => {
    if (!token) return;
    const expiresAt = readTokenExpiry(token);
    if (expiresAt === null) return;

    const timer = window.setTimeout(
      () => clearSession(true),
      Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMER_DELAY_MS),
    );
    // Timers can fire late after a laptop sleeps; check again when the tab is shown.
    const checkOnReturn = () => {
      if (document.visibilityState === 'visible' && isExpired(token)) clearSession(true);
    };
    document.addEventListener('visibilitychange', checkOnReturn);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkOnReturn);
    };
  }, [token, clearSession]);

  // Keep every open tab on the same session: signing out (or in) in one tab
  // applies to the others.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== TOKEN_STORAGE_KEY) return;
      const nextToken = readStoredToken();
      if (!nextToken) {
        setToken(null);
        setUser(null);
        setStatus('anonymous');
      } else if (nextToken !== token) {
        setStatus('loading');
        setToken(nextToken);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [token]);

  const applySession = useCallback((nextToken: string, nextUser: PublicUser) => {
    freshlyAuthenticatedToken.current = nextToken;
    writeStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setStatus('authenticated');
    setSessionEnded(false);
  }, []);

  const signIn = useCallback(
    async (payload: SignInPayload) => {
      const result = await authApi.signIn(payload);
      applySession(result.accessToken, result.user);
    },
    [applySession],
  );

  const signUp = useCallback(
    async (payload: SignUpPayload) => {
      const result = await authApi.signUp(payload);
      applySession(result.accessToken, result.user);
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    const currentToken = token;

    // Clear the local session first so the UI responds immediately.
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    setStatus('anonymous');

    if (currentToken) {
      try {
        await authApi.signOut(currentToken);
      } catch {
        // The local session is already gone; the token expires on its own.
      }
    }
  }, [token]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, sessionEnded, signIn, signUp, signOut }),
    [status, user, sessionEnded, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
