/**
 * Reads the `exp` claim of a JWT, in milliseconds since the epoch.
 *
 * The signature is not checked: the server does that on every request. The
 * value is only used to end the session in the browser when the server would
 * start rejecting the token anyway. Returns null for anything unreadable.
 */
export function readTokenExpiry(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims: unknown = JSON.parse(atob(padded));
    if (claims && typeof claims === 'object' && 'exp' in claims) {
      const { exp } = claims as { exp: unknown };
      if (typeof exp === 'number' && Number.isFinite(exp)) return exp * 1000;
    }
    return null;
  } catch {
    return null;
  }
}
