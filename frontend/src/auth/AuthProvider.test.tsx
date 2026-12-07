// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './auth-context';

const TOKEN_STORAGE_KEY = 'easygenerator.auth.token';

const PROFILE = {
  id: '65f1c0d5b1a4c2f1d8a9b123',
  email: 'mostafa@example.com',
  name: 'Mostafa Mahmoud',
  createdAt: '2026-12-07T10:00:00.000Z',
};

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenExpiringIn(secondsFromNow: number): string {
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow;
  return `${base64Url({ alg: 'HS256' })}.${base64Url({ sub: PROFILE.id, exp })}.signature`;
}

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

/** Shows the context and exposes its actions as buttons. */
function Probe() {
  const { status, user, sessionEnded, signIn, signUp, signOut } = useAuth();
  const credentials = { email: PROFILE.email, password: 'Str0ng!Pass' };
  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="user">{user?.name ?? 'none'}</p>
      <p data-testid="ended">{String(sessionEnded)}</p>
      <button onClick={() => void signIn(credentials)}>sign in</button>
      <button onClick={() => void signUp({ ...credentials, name: PROFILE.name })}>sign up</button>
      <button onClick={() => void signOut()}>sign out</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

const statusText = () => screen.getByTestId('status').textContent;

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('AuthProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('refuses to be used outside the provider', () => {
    // React reports the render error before rethrowing it; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const swallow = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', swallow);
    try {
      expect(() => render(<Probe />)).toThrow('useAuth must be used inside <AuthProvider>.');
    } finally {
      window.removeEventListener('error', swallow);
    }
  });

  it('starts anonymous when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    stubFetch(() => Promise.reject(new Error('no request expected')));

    renderProvider();
    expect(statusText()).toBe('anonymous');
  });

  it('signs in and out even when storage cannot be written', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    stubFetch(async (url) =>
      url.endsWith('/sign-in')
        ? json(200, { accessToken: tokenExpiringIn(900), user: PROFILE })
        : json(204),
    );

    renderProvider();
    fireEvent.click(screen.getByText('sign in'));
    await waitFor(() => expect(statusText()).toBe('authenticated'));

    fireEvent.click(screen.getByText('sign out'));
    await waitFor(() => expect(statusText()).toBe('anonymous'));
  });

  it('signs up and uses the returned profile without another request', async () => {
    const fetchMock = stubFetch(async () =>
      json(201, { accessToken: tokenExpiringIn(900), user: PROFILE }),
    );

    renderProvider();
    fireEvent.click(screen.getByText('sign up'));

    await waitFor(() => expect(statusText()).toBe('authenticated'));
    expect(screen.getByTestId('user').textContent).toBe(PROFILE.name);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).not.toBeNull();
  });

  it('signs out locally without a request when there is no session', async () => {
    const fetchMock = stubFetch(() => Promise.reject(new Error('no request expected')));

    renderProvider();
    fireEvent.click(screen.getByText('sign out'));

    await waitFor(() => expect(statusText()).toBe('anonymous'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ends the session as revoked when the API answers 403', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(900));
    stubFetch(async () => json(403, { message: 'Forbidden' }));

    renderProvider();

    await waitFor(() => expect(screen.getByTestId('ended').textContent).toBe('true'));
    expect(statusText()).toBe('anonymous');
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('keeps the token when the API is down, so a reload can retry', async () => {
    const token = tokenExpiringIn(900);
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    stubFetch(async () => json(500, { message: 'Internal server error' }));

    renderProvider();

    await waitFor(() => expect(statusText()).toBe('anonymous'));
    expect(screen.getByTestId('ended').textContent).toBe('false');
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(token);
  });

  it('ignores a profile or an error that arrives after unmount', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(900));
    const late = deferred<Response>();
    stubFetch(() => late.promise);

    const first = renderProvider();
    first.unmount();
    await act(async () => late.resolve(json(200, PROFILE)));

    const failing = deferred<Response>();
    stubFetch(() => failing.promise);
    const second = renderProvider();
    second.unmount();
    await act(async () => failing.reject(new TypeError('Failed to fetch')));

    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).not.toBeNull();
  });

  describe('when the tab becomes visible again', () => {
    function setVisibility(state: DocumentVisibilityState) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      document.dispatchEvent(new Event('visibilitychange'));
    }

    afterEach(() => {
      delete (document as unknown as Record<string, unknown>).visibilityState;
    });

    async function signedIn() {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(60));
      stubFetch(async () => json(200, PROFILE));
      renderProvider();
      await waitFor(() => expect(statusText()).toBe('authenticated'));
    }

    it('ends a session whose token expired while the tab was away', async () => {
      await signedIn();
      const later = Date.now() + 120_000;
      vi.spyOn(Date, 'now').mockReturnValue(later);

      act(() => setVisibility('hidden'));
      expect(statusText()).toBe('authenticated');

      act(() => setVisibility('visible'));
      expect(statusText()).toBe('anonymous');
      expect(screen.getByTestId('ended').textContent).toBe('true');
    });

    it('keeps a session whose token is still valid', async () => {
      await signedIn();
      act(() => setVisibility('visible'));
      expect(statusText()).toBe('authenticated');
    });
  });

  describe('across tabs', () => {
    function storageEvent(key: string | null) {
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key }));
      });
    }

    it('ignores changes to other keys and repeats of the same token', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(900));
      const fetchMock = stubFetch(async () => json(200, PROFILE));
      renderProvider();
      await waitFor(() => expect(statusText()).toBe('authenticated'));

      storageEvent('some.other.key');
      storageEvent(TOKEN_STORAGE_KEY);

      expect(statusText()).toBe('authenticated');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('picks up a sign-in made in another tab', async () => {
      const fetchMock = stubFetch(async () => json(200, PROFILE));
      renderProvider();
      expect(statusText()).toBe('anonymous');

      window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(900));
      storageEvent(TOKEN_STORAGE_KEY);

      await waitFor(() => expect(statusText()).toBe('authenticated'));
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('follows storage being cleared in another tab', async () => {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(900));
      stubFetch(async () => json(200, PROFILE));
      renderProvider();
      await waitFor(() => expect(statusText()).toBe('authenticated'));

      window.localStorage.clear();
      storageEvent(null);

      expect(statusText()).toBe('anonymous');
    });
  });
});
