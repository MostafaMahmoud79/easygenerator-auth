import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, authApi } from '../api/client';
import type { PublicUser, SignInPayload, SignUpPayload } from '../api/types';
import { AuthContext } from './auth-context';
import type { AuthContextValue, AuthStatus } from './auth-context';

const TOKEN_STORAGE_KEY = 'easygenerator.auth.token';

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

  // Set right after a successful sign-in/sign-up so the session check below
  // does not immediately re-fetch the profile it already has.
  const freshlyAuthenticatedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setStatus('anonymous');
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
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;

        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          // The token expired or was revoked on the server.
          writeStoredToken(null);
          setToken(null);
        }
        setUser(null);
        setStatus('anonymous');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  const applySession = useCallback((nextToken: string, nextUser: PublicUser) => {
    freshlyAuthenticatedToken.current = nextToken;
    writeStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setStatus('authenticated');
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
    () => ({ status, user, signIn, signUp, signOut }),
    [status, user, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
