import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, describeError } from './client';

function respondWith(status: number, body?: string) {
  const fetchMock = vi.fn(async () => new Response(body ?? null, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('expected the request to fail');
}

const CREDENTIALS = { email: 'mostafa@example.com', password: 'Str0ng!Pass' };

describe('API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts JSON and returns the parsed body', async () => {
    const fetchMock = respondWith(200, JSON.stringify({ accessToken: 'token' }));

    await expect(authApi.signIn(CREDENTIALS)).resolves.toEqual({ accessToken: 'token' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/auth/sign-in');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify(CREDENTIALS));
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init.headers).get('Authorization')).toBeNull();
  });

  it('sends the bearer token and no body on protected GETs', async () => {
    const fetchMock = respondWith(200, JSON.stringify({ id: 'user-1' }));

    await authApi.me('jwt-token');

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer jwt-token');
    expect(new Headers(init.headers).get('Content-Type')).toBeNull();
    expect(init.body).toBeUndefined();
  });

  it('resolves a 204 without reading a body', async () => {
    respondWith(204);
    await expect(authApi.signOut('jwt-token')).resolves.toBeUndefined();
  });

  it('keeps every validation message, showing the first', async () => {
    respondWith(400, JSON.stringify({ message: ['Email is invalid.', 'Name is too short.'] }));

    const error = await caught(authApi.signUp({ ...CREDENTIALS, name: 'Mo' }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Email is invalid.');
    expect(error.details).toEqual(['Email is invalid.', 'Name is too short.']);
  });

  it('uses a single message as is', async () => {
    respondWith(401, JSON.stringify({ message: 'Invalid email or password.' }));

    const error = await caught(authApi.signIn(CREDENTIALS));
    expect(error.message).toBe('Invalid email or password.');
    expect(error.details).toEqual([]);
  });

  it('falls back to a generic message when the body has no usable one', async () => {
    for (const body of [
      'not json',
      JSON.stringify({ message: '' }),
      JSON.stringify({ message: [] }),
      '42',
    ]) {
      respondWith(502, body);
      const error = await caught(authApi.signIn(CREDENTIALS));
      expect(error.status).toBe(502);
      expect(error.message).toBe('Request failed with status 502.');
    }
  });

  it('copes with a message list whose first entry is empty', async () => {
    respondWith(400, JSON.stringify({ message: [null] }));
    expect((await caught(authApi.signIn(CREDENTIALS))).message).toBe('Request failed.');
  });

  it('reports a network failure as status 0 with a helpful message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = await caught(authApi.signIn(CREDENTIALS));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toContain('Could not reach the server');
  });

  it('lets an aborted request surface as an AbortError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')));

    const error = await caught(authApi.me('jwt-token', new AbortController().signal));
    expect(error).toBeInstanceOf(DOMException);
    expect((error as unknown as DOMException).name).toBe('AbortError');
  });
});

describe('describeError', () => {
  it('joins validation details into one sentence', () => {
    expect(describeError(new ApiError('First.', 400, ['First.', 'Second.']))).toBe(
      'First. Second.',
    );
  });

  it('uses the message of an API error without details', () => {
    expect(describeError(new ApiError('Invalid email or password.', 401))).toBe(
      'Invalid email or password.',
    );
  });

  it('never shows the text of an unexpected error', () => {
    expect(describeError(new Error('stack trace with secrets'))).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
