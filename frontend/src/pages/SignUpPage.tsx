import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, describeError } from '../api/client';
import { useAuth } from '../auth/auth-context';
import { Alert } from '../components/Alert';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { TextField } from '../components/TextField';
import { hasErrors, validateSignUpField, validateSignUpForm } from '../lib/validation';
import type { FieldErrors, SignUpValues } from '../lib/validation';

const INITIAL_VALUES: SignUpValues = { name: '', email: '', password: '' };

export function SignUpPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState<SignUpValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FieldErrors<keyof SignUpValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field: keyof SignUpValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleBlur = (field: keyof SignUpValues) => () => {
    setErrors((current) => ({
      ...current,
      [field]: validateSignUpField(field, values) ?? undefined,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationErrors = validateSignUpForm(values);
    if (hasErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormError(null);
      // Move keyboard and screen-reader users to the first field that needs fixing.
      const firstInvalid = (['name', 'email', 'password'] as const).find(
        (field) => validationErrors[field],
      );
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      await signUp({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      navigate('/app', { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // Shown on the field the user has to change, not as a generic banner.
        setErrors({ email: 'An account with this email already exists.' });
      } else {
        setFormError(describeError(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <main className="auth-card">
        <header className="auth-card__header">
          <p className="auth-card__eyebrow">Create account</p>
          <h1 className="auth-card__title">Sign up</h1>
          <p className="auth-card__subtitle">It takes less than a minute.</p>
        </header>

        {formError ? <Alert>{formError}</Alert> : null}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <TextField
            id="name"
            label="Name"
            value={values.name}
            onChange={handleChange('name')}
            onBlur={handleBlur('name')}
            error={errors.name}
            autoComplete="name"
            placeholder="Mostafa Mahmoud"
            disabled={submitting}
          />

          <TextField
            id="email"
            label="Email"
            type="email"
            value={values.email}
            onChange={handleChange('email')}
            onBlur={handleBlur('email')}
            error={errors.email}
            autoComplete="email"
            placeholder="you@example.com"
            disabled={submitting}
          />

          <div>
            <TextField
              id="password"
              label="Password"
              type="password"
              value={values.password}
              onChange={handleChange('password')}
              onBlur={handleBlur('password')}
              error={errors.password}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              disabled={submitting}
            />
            <PasswordChecklist password={values.password} />
          </div>

          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-card__footer">
          Already have an account? <Link to="/sign-in">Sign in</Link>
        </p>
      </main>
    </div>
  );
}
