/**
 * The password rules from the task brief, in one place, so the API validation,
 * the tests and the documentation cannot drift apart.
 *
 * The upper bound is not arbitrary: bcrypt only reads the first 72 *bytes* of a
 * password, so longer inputs would silently share a hash (a different password
 * with the same first 72 bytes would sign in). The limit is measured in UTF-8
 * bytes, not characters, because "é" or an emoji takes 2-4 bytes.
 */
export const PASSWORD_POLICY = {
  minLength: 8,
  maxBytes: 72,
  requiresLetter: /[A-Za-z]/,
  requiresNumber: /\d/,
  requiresSpecialCharacter: /[^A-Za-z0-9]/,
  description:
    'Password must be at least 8 characters long and include at least one letter, one number and one special character.',
  tooLongDescription:
    'Password must be at most 72 characters long (accented letters and emoji count as more than one).',
} as const;

export function isPasswordWithinBcryptLimit(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') <= PASSWORD_POLICY.maxBytes;
}

export function isPasswordStrong(password: string): boolean {
  return (
    password.length >= PASSWORD_POLICY.minLength &&
    isPasswordWithinBcryptLimit(password) &&
    PASSWORD_POLICY.requiresLetter.test(password) &&
    PASSWORD_POLICY.requiresNumber.test(password) &&
    PASSWORD_POLICY.requiresSpecialCharacter.test(password)
  );
}
