// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const TOKEN_STORAGE_KEY = 'easygenerator.auth.token';

const PROFILE = {
  id: '65f1c0d5b1a4c2f1d8a9b123',
  email: 'mostafa@example.com',
  name: 'Mostafa Mahmoud',
  createdAt: '2026-12-07T10:00:00.000Z',
};

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Routes the client's fetch calls to canned API answers. */
function mockApi(handlers: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`;
    const handler = handlers[key];
    if (!handler) {
      throw new Error(`Unexpected request: ${key}`);
    }
    return handler();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A JWT-shaped token that expires `secondsFromNow` from now (the signature is not checked here). */
function tokenExpiringIn(secondsFromNow: number): string {
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow;
  return `${base64Url({ alg: 'HS256' })}.${base64Url({ sub: PROFILE.id, exp })}.signature`;
}

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('App routing and session', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('sends a visitor without a session from /app to the sign-in page', async () => {
    const fetchMock = mockApi({});

    renderAt('/app');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(window.location.pathname).toBe('/sign-in');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('restores a stored session through the protected endpoint', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored.jwt.token');
    const fetchMock = mockApi({ 'GET /api/v1/auth/me': () => jsonResponse(200, PROFILE) });

    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();
    expect(screen.getAllByText('Mostafa Mahmoud').length).toBeGreaterThan(0);

    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer stored.jwt.token');
  });

  it('drops a token the API rejects and returns to sign-in', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'revoked.jwt.token');
    mockApi({
      'GET /api/v1/auth/me': () =>
        jsonResponse(401, { statusCode: 401, message: 'Session is no longer valid.' }),
    });

    renderAt('/app');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('keeps a signed-in user off the sign-in page', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored.jwt.token');
    mockApi({ 'GET /api/v1/auth/me': () => jsonResponse(200, PROFILE) });

    renderAt('/sign-in');

    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();
    expect(window.location.pathname).toBe('/app');
  });

  it('logs out: revokes the token on the server and clears the session', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored.jwt.token');
    const fetchMock = mockApi({
      'GET /api/v1/auth/me': () => jsonResponse(200, PROFILE),
      'POST /api/v1/auth/sign-out': () => new Response(null, { status: 204 }),
    });

    renderAt('/app');
    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/sign-out', expect.anything()),
    );
  });

  it('signs in and lands on the application page', async () => {
    mockApi({
      'POST /api/v1/auth/sign-in': () =>
        jsonResponse(200, {
          accessToken: 'fresh.jwt.token',
          tokenType: 'Bearer',
          expiresIn: 3600,
          user: PROFILE,
        }),
    });

    renderAt('/sign-in');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'mostafa@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!Pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('fresh.jwt.token');
  });

  it('shows the API error when the credentials are wrong', async () => {
    mockApi({
      'POST /api/v1/auth/sign-in': () =>
        jsonResponse(401, { statusCode: 401, message: 'Invalid email or password.' }),
    });

    renderAt('/sign-in');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'mostafa@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Wr0ng!Pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid email or password.')).toBeTruthy();
    expect(window.location.pathname).toBe('/sign-in');
  });

  it('puts a duplicate-email error on the email field during sign-up', async () => {
    mockApi({
      'POST /api/v1/auth/sign-up': () =>
        jsonResponse(409, {
          statusCode: 409,
          message: 'An account with this email already exists.',
        }),
    });

    renderAt('/sign-up');
    fireEvent.change(await screen.findByLabelText('Name'), {
      target: { value: 'Mostafa Mahmoud' },
    });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'mostafa@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!Pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    const emailInput = screen.getByLabelText('Email');
    await waitFor(() => expect(emailInput.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getAllByText('An account with this email already exists.')).toHaveLength(1);
  });

  it('moves focus to the first invalid field when the form is submitted empty', async () => {
    mockApi({});

    renderAt('/sign-up');
    fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));

    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
  });

  it('hides the password by default and lets the user show and hide it', async () => {
    mockApi({});

    renderAt('/sign-in');
    const passwordInput = await screen.findByLabelText('Password');
    expect(passwordInput.getAttribute('type')).toBe('password');

    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(toggle);
    expect(passwordInput.getAttribute('type')).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' }).getAttribute('aria-pressed')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput.getAttribute('type')).toBe('password');
  });

  it('masks a revealed password again while the form submits', async () => {
    let answer: (response: Response) => void = () => undefined;
    // The sign-in request stays pending until the test answers it.
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      ),
    );

    renderAt('/sign-in');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'mostafa@example.com' },
    });
    const passwordInput = screen.getByLabelText('Password');
    fireEvent.change(passwordInput, { target: { value: 'Str0ng!Pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.getAttribute('type')).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(passwordInput.getAttribute('type')).toBe('password'));

    answer(jsonResponse(401, { statusCode: 401, message: 'Invalid email or password.' }));
    expect(await screen.findByText('Invalid email or password.')).toBeTruthy();
  });

  it('keeps the typed name and email after a refresh, but never the password', async () => {
    mockApi({});

    const firstVisit = renderAt('/sign-up');
    fireEvent.change(await screen.findByLabelText('Name'), {
      target: { value: 'Mostafa Mahmoud' },
    });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'mostafa@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!Pass' } });
    firstVisit.unmount();

    // A fresh render stands in for the page reload.
    renderAt('/sign-up');
    expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Mostafa Mahmoud');
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('mostafa@example.com');
    expect(screen.getByLabelText<HTMLInputElement>('Password').value).toBe('');
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain('Str0ng!Pass');
  });

  it('forgets the draft once sign-in succeeds', async () => {
    mockApi({
      'POST /api/v1/auth/sign-in': () =>
        jsonResponse(200, {
          accessToken: 'fresh.jwt.token',
          tokenType: 'Bearer',
          expiresIn: 3600,
          user: PROFILE,
        }),
    });

    renderAt('/sign-in');
    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'mostafa@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!Pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();
    expect(window.sessionStorage.length).toBe(0);
  });

  it('signs the user out when the token expires and says why', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(2));
    mockApi({ 'GET /api/v1/auth/me': () => jsonResponse(200, PROFILE) });

    renderAt('/app');
    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();

    expect(await screen.findByRole('heading', { name: 'Sign in' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Your session has ended');
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('does not call the API with a stored token that has already expired', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, tokenExpiringIn(-60));
    const fetchMock = mockApi({});

    renderAt('/app');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Your session has ended');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('follows a sign-out made in another tab', async () => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'stored.jwt.token');
    mockApi({ 'GET /api/v1/auth/me': () => jsonResponse(200, PROFILE) });

    renderAt('/app');
    expect(
      await screen.findByRole('heading', { name: 'Welcome to the application.' }),
    ).toBeTruthy();

    // What the browser does in this tab when another tab removes the token.
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: TOKEN_STORAGE_KEY, newValue: null }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    // The user chose to sign out, so there is no "session ended" notice.
    expect(screen.queryByRole('status')).toBeNull();
  });
});
