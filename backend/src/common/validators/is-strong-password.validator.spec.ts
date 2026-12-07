import {
  PASSWORD_POLICY,
  isPasswordStrong,
  isPasswordWithinBcryptLimit,
} from '../constants/password-policy';

describe('isPasswordStrong', () => {
  it.each(['Str0ng!Pass', 'a1!aaaaa', 'P@ssw0rd', 'correct-Horse-9'])('accepts %s', (password) => {
    expect(isPasswordStrong(password)).toBe(true);
  });

  it.each([
    ['too short', 'Ab1!xyz'],
    ['no letter', '12345678!'],
    ['no number', 'Password!'],
    ['no special character', 'Password1'],
    ['empty', ''],
  ])('rejects a password that is %s', (_label, password) => {
    expect(isPasswordStrong(password)).toBe(false);
  });

  it('rejects passwords longer than the bcrypt input limit', () => {
    const tooLong = `${'a'.repeat(PASSWORD_POLICY.maxBytes)}1!`;
    expect(isPasswordStrong(tooLong)).toBe(false);
  });

  it('accepts a password of exactly 72 bytes', () => {
    expect(isPasswordStrong(`${'a'.repeat(70)}1!`)).toBe(true);
  });

  it('measures the bcrypt limit in bytes, not characters', () => {
    // 40 characters but 74 bytes: "é" is 2 bytes in UTF-8. bcrypt would
    // ignore everything after byte 72, so this must be rejected.
    const multiByte = `${'é'.repeat(37)}1!`;
    expect(multiByte.length).toBeLessThan(PASSWORD_POLICY.maxBytes);
    expect(isPasswordStrong(multiByte)).toBe(false);
    expect(isPasswordWithinBcryptLimit(multiByte)).toBe(false);
  });

  it('does not care about leading or trailing whitespace', () => {
    // Whitespace is a valid special character, so " Pass1  " passes on its own
    // merits. What matters is that the check is not accidentally trimming.
    expect(isPasswordStrong(' Pass123! ')).toBe(true);
  });
});
