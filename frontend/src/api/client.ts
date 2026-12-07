import type { AuthResponse, PublicUser, SignInPayload, SignUpPayload } from './types';

/**
 * Relative by default so the same build works behind a reverse proxy and in
 * the Vite dev server (which proxies /api to the API).
 */
const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/+$/, '');

/** An error the API returned, or a transport failure (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly details: string[];

  constructor(message: string, status: number, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
}

interface ErrorBody {
  message?: string | string[];
}

function toApiError(payload: unknown, status: number): ApiError {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const { message } = payload as ErrorBody;
    if (Array.isArray(message) && message.length > 0) {
      return new ApiError(message[0] ?? 'Request failed.', status, message);
    }
    if (typeof message === 'string' && message.length > 0) {
      return new ApiError(message, status);
    }
  }

  return new ApiError(`Request failed with status ${status}.`, status);
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, signal } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw toApiError(payload, response.status);
  }

  return payload as T;
}

export const authApi = {
  signUp: (payload: SignUpPayload): Promise<AuthResponse> =>
    request<AuthResponse>('/auth/sign-up', { method: 'POST', body: payload }),

  signIn: (payload: SignInPayload): Promise<AuthResponse> =>
    request<AuthResponse>('/auth/sign-in', { method: 'POST', body: payload }),

  me: (token: string, signal?: AbortSignal): Promise<PublicUser> =>
    request<PublicUser>('/auth/me', { token, signal }),

  signOut: (token: string): Promise<void> =>
    request<void>('/auth/sign-out', { method: 'POST', token }),
};

/** Turns any thrown value into a sentence that can be shown to the user. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.details.length > 0 ? error.details.join(' ') : error.message;
  }
  return 'Something went wrong. Please try again.';
}
