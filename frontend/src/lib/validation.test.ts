import { describe, expect, it } from 'vitest';
import {
  hasErrors,
  passwordChecks,
  validateEmail,
  validateName,
  validatePassword,
  validateSignInForm,
  validateSignUpForm,
} from './validation';

const TOO_LONG_MESSAGE =
  'Password must be at most 72 characters long (accented letters and emoji count as more than one).';

describe('validateEmail', () => {
  it('accepts a normal address', () => {
    expect(validateEmail('mostafa@example.com')).toBeNull();
  });

  it('ignores surrounding whitespace', () => {
    expect(validateEmail('  mostafa@example.com  ')).toBeNull();
  });

  it.each([
    '',
    '   ',
    'not-an-email',
    'missing@domain',
    'two@@example.com',
    'spaces in@example.com',
  ])('rejects %j', (value) => {
    expect(validateEmail(value)).not.toBeNull();
  });

  it('reports a missing value separately from a malformed one', () => {
    expect(validateEmail('')).toBe('Email is required.');
    expect(validateEmail('nope')).toBe('Email must be a valid email address.');
  });
});

describe('validateName', () => {
  it('accepts a name of exactly the minimum length', () => {
    expect(validateName('Ali')).toBeNull();
  });

  it('rejects a name shorter than the minimum, ignoring whitespace', () => {
    expect(validateName('  Al  ')).toBe('Name must be at least 3 characters long.');
  });

  it('rejects a name longer than the maximum', () => {
    expect(validateName('a'.repeat(61))).toBe('Name must be at most 60 characters long.');
  });
});

describe('validatePassword', () => {
  it('accepts a password that meets every rule', () => {
    expect(validatePassword('Str0ng!Pass')).toBeNull();
  });

  it.each([
    ['Ab1!', 'Password must be at least 8 characters long.'],
    ['12345678!', 'Password must include at least one letter.'],
    ['Password!', 'Password must include at least one number.'],
    ['Password1', 'Password must include at least one special character.'],
  ])('explains what %s is missing', (value, message) => {
    expect(validatePassword(value)).toBe(message);
  });

  it('rejects passwords beyond the bcrypt input limit', () => {
    expect(validatePassword(`${'a'.repeat(72)}1!`)).toBe(TOO_LONG_MESSAGE);
  });

  it('accepts a password of exactly 72 bytes', () => {
    expect(validatePassword(`${'a'.repeat(70)}1!`)).toBeNull();
  });

  it('counts the limit in bytes, like the server, not characters', () => {
    // 39 characters but 74 bytes: each "é" is 2 bytes in UTF-8.
    expect(validatePassword(`${'é'.repeat(37)}1!`)).toBe(TOO_LONG_MESSAGE);
  });
});

describe('passwordChecks', () => {
  it('marks each satisfied rule', () => {
    const checks = passwordChecks('Str0ng!Pass');

    expect(checks.map((check) => check.met)).toEqual([true, true, true, true]);
  });

  it('marks the rules an empty password fails', () => {
    const checks = passwordChecks('');

    expect(checks.map((check) => check.met)).toEqual([false, false, false, false]);
  });
});

describe('validateSignUpForm', () => {
  it('returns no errors for valid input', () => {
    const errors = validateSignUpForm({
      name: 'Mostafa Mahmoud',
      email: 'mostafa@example.com',
      password: 'Str0ng!Pass',
    });

    expect(hasErrors(errors)).toBe(false);
  });

  it('returns one error per invalid field', () => {
    const errors = validateSignUpForm({ name: 'Al', email: 'nope', password: 'short' });

    expect(Object.keys(errors).sort()).toEqual(['email', 'name', 'password']);
  });
});

describe('validateSignInForm', () => {
  it('only requires both fields to be present and the email to be valid', () => {
    expect(hasErrors(validateSignInForm({ email: 'mostafa@example.com', password: 'x' }))).toBe(
      false,
    );
    expect(validateSignInForm({ email: 'nope', password: '' })).toEqual({
      email: 'Email must be a valid email address.',
      password: 'Password is required.',
    });
  });
});
