import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { describeError } from '../api/client';
import { useAuth } from '../auth/auth-context';
import { Alert } from '../components/Alert';
import { TextField } from '../components/TextField';
import { hasErrors, validateSignInField, validateSignInForm } from '../lib/validation';
import type { FieldErrors, SignInValues } from '../lib/validation';

const INITIAL_VALUES: SignInValues = { email: '', password: '' };

export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState<SignInValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FieldErrors<keyof SignInValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field: keyof SignInValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleBlur = (field: keyof SignInValues) => () => {
    setErrors((current) => ({
      ...current,
      [field]: validateSignInField(field, values) ?? undefined,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationErrors = validateSignInForm(values);
    if (hasErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormError(null);
      // Move keyboard and screen-reader users to the first field that needs fixing.
      const firstInvalid = (['email', 'password'] as const).find(
        (field) => validationErrors[field],
      );
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      await signIn({ email: values.email.trim(), password: values.password });
      navigate('/app', { replace: true });
    } catch (error) {
      setFormError(describeError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <main className="auth-card">
        <header className="auth-card__header">
          <p className="auth-card__eyebrow">Welcome back</p>
          <h1 className="auth-card__title">Sign in</h1>
          <p className="auth-card__subtitle">Use the email and password you signed up with.</p>
        </header>

        {formError ? <Alert>{formError}</Alert> : null}

        <form className="form" onSubmit={handleSubmit} noValidate>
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

          <TextField
            id="password"
            label="Password"
            type="password"
            value={values.password}
            onChange={handleChange('password')}
            onBlur={handleBlur('password')}
            error={errors.password}
            autoComplete="current-password"
            placeholder="Your password"
            disabled={submitting}
          />

          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="auth-card__footer">
          New here? <Link to="/sign-up">Create an account</Link>
        </p>
      </main>
    </div>
  );
}
