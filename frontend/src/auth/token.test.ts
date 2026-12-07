import { describe, expect, it } from 'vitest';
import { readTokenExpiry } from './token';

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenWith(claims: unknown): string {
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(claims)}.signature`;
}

describe('readTokenExpiry', () => {
  it('returns the exp claim in milliseconds', () => {
    expect(readTokenExpiry(tokenWith({ sub: 'user-1', exp: 1_800_000_000 }))).toBe(
      1_800_000_000_000,
    );
  });

  it('decodes base64url payloads that need padding and use - or _', () => {
    // A name with characters that encode to "-" and "_" in base64url.
    const token = tokenWith({ name: '>>>???', exp: 1_700_000_001 });
    expect(readTokenExpiry(token)).toBe(1_700_000_001_000);
  });

  it('returns null when there is no usable exp claim', () => {
    expect(readTokenExpiry(tokenWith({ sub: 'user-1' }))).toBeNull();
    expect(readTokenExpiry(tokenWith({ exp: 'tomorrow' }))).toBeNull();
  });

  it('returns null for malformed tokens instead of throwing', () => {
    expect(readTokenExpiry('')).toBeNull();
    expect(readTokenExpiry('not-a-jwt')).toBeNull();
    expect(readTokenExpiry('a.%%%.c')).toBeNull();
    expect(readTokenExpiry('stored.jwt.token')).toBeNull();
  });
});
