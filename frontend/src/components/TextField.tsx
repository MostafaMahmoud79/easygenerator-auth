import { useState } from 'react';
import type { KeyboardEvent } from 'react';

interface TextFieldProps {
  id: string;
  label: string;
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  hint?: string;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
  /** For password fields: adds a show/hide button. The value starts hidden. */
  revealable?: boolean;
}

export function TextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  hint,
  autoComplete,
  placeholder,
  disabled = false,
  revealable = false,
}: TextFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Hide the password again while the form is submitting, so the browser and
  // password managers never see it in a plain text field.
  if (disabled && revealed) {
    setRevealed(false);
  }

  const isPassword = type === 'password';
  const canReveal = isPassword && revealable;
  const inputType = canReveal && revealed ? 'text' : type;

  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const capsId = `${id}-caps`;
  const showCapsWarning = isPassword && capsLockOn;
  const describedBy = [
    error ? errorId : null,
    hint ? hintId : null,
    showCapsWarning ? capsId : null,
  ]
    .filter(Boolean)
    .join(' ');

  const trackCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isPassword) setCapsLockOn(event.getModifierState('CapsLock'));
  };

  const inputClassName = [
    'field__input',
    error ? 'field__input--invalid' : null,
    canReveal ? 'field__input--with-action' : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="field__control">
        <input
          id={id}
          className={inputClassName}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => {
            setCapsLockOn(false);
            onBlur?.();
          }}
          onKeyDown={trackCapsLock}
          onKeyUp={trackCapsLock}
          autoComplete={autoComplete}
          autoCapitalize={type === 'text' ? undefined : 'none'}
          autoCorrect={type === 'text' ? undefined : 'off'}
          spellCheck={type === 'text' ? undefined : false}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
        />
        {canReveal ? (
          <button
            type="button"
            className="field__action"
            onClick={() => setRevealed((current) => !current)}
            disabled={disabled}
            aria-controls={id}
            aria-pressed={revealed}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            title={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        ) : null}
      </div>
      {showCapsWarning ? (
        <p className="field__warning" id={capsId} aria-live="polite">
          Caps Lock is on.
        </p>
      ) : null}
      {hint && !error ? (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field__error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.9 3.8" />
      <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m2 2 20 20" />
    </svg>
  );
}
