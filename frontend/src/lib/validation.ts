/**
 * Client-side rules. They mirror the server's rules exactly (the server is
 * still the authority: it validates every request again), so the user gets
 * feedback without a round trip.
 */
export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 60;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt reads only the first 72 bytes, so the limit is in UTF-8 bytes, not characters. */
export const PASSWORD_MAX_BYTES = 72;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const utf8 = new TextEncoder();

function isWithinPasswordByteLimit(value: string): boolean {
  return utf8.encode(value).length <= PASSWORD_MAX_BYTES;
}

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export interface SignUpValues {
  name: string;
  email: string;
  password: string;
}

export interface SignInValues {
  email: string;
  password: string;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (email.length === 0) {
    return 'Email is required.';
  }
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return 'Email must be a valid email address.';
  }
  return null;
}

export function validateName(value: string): string | null {
  const name = value.trim();
  if (name.length === 0) {
    return 'Name is required.';
  }
  if (name.length < NAME_MIN_LENGTH) {
    return `Name must be at least ${NAME_MIN_LENGTH} characters long.`;
  }
  if (name.length > NAME_MAX_LENGTH) {
    return `Name must be at most ${NAME_MAX_LENGTH} characters long.`;
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length === 0) {
    return 'Password is required.';
  }
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (!isWithinPasswordByteLimit(value)) {
    return `Password must be at most ${PASSWORD_MAX_BYTES} characters long (accented letters and emoji count as more than one).`;
  }
  if (!/[A-Za-z]/.test(value)) {
    return 'Password must include at least one letter.';
  }
  if (!/\d/.test(value)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    return 'Password must include at least one special character.';
  }
  return null;
}

export interface PasswordCheck {
  id: 'length' | 'letter' | 'number' | 'special';
  label: string;
  met: boolean;
}

/** The live checklist shown under the password field. */
export function passwordChecks(value: string): PasswordCheck[] {
  return [
    {
      id: 'length',
      label: `At least ${PASSWORD_MIN_LENGTH} characters`,
      met: value.length >= PASSWORD_MIN_LENGTH && isWithinPasswordByteLimit(value),
    },
    { id: 'letter', label: 'One letter', met: /[A-Za-z]/.test(value) },
    { id: 'number', label: 'One number', met: /\d/.test(value) },
    { id: 'special', label: 'One special character', met: /[^A-Za-z0-9]/.test(value) },
  ];
}

export function validateSignUpField(
  field: keyof SignUpValues,
  values: SignUpValues,
): string | null {
  switch (field) {
    case 'name':
      return validateName(values.name);
    case 'email':
      return validateEmail(values.email);
    case 'password':
      return validatePassword(values.password);
  }
}

export function validateSignUpForm(values: SignUpValues): FieldErrors<keyof SignUpValues> {
  const errors: FieldErrors<keyof SignUpValues> = {};

  (['name', 'email', 'password'] as const).forEach((field) => {
    const error = validateSignUpField(field, values);
    if (error) {
      errors[field] = error;
    }
  });

  return errors;
}

export function validateSignInField(
  field: keyof SignInValues,
  values: SignInValues,
): string | null {
  if (field === 'email') {
    return validateEmail(values.email);
  }
  return values.password.length === 0 ? 'Password is required.' : null;
}

export function validateSignInForm(values: SignInValues): FieldErrors<keyof SignInValues> {
  const errors: FieldErrors<keyof SignInValues> = {};

  (['email', 'password'] as const).forEach((field) => {
    const error = validateSignInField(field, values);
    if (error) {
      errors[field] = error;
    }
  });

  return errors;
}

export function hasErrors<Field extends string>(errors: FieldErrors<Field>): boolean {
  return Object.keys(errors).length > 0;
}
