// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TextField } from './TextField';

function pressKey(input: HTMLElement, capsLock: boolean) {
  fireEvent.keyDown(input, { key: 'a', modifierCapsLock: capsLock });
}

describe('TextField', () => {
  afterEach(cleanup);

  it('links its label, error and invalid state for assistive technology', () => {
    render(<TextField id="email" label="Email" value="" onChange={() => {}} error="Required." />);

    const input = screen.getByLabelText('Email');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('email-error');
    expect(screen.getByRole('alert').textContent).toBe('Required.');
  });

  it('reports typed values', () => {
    const onChange = vi.fn();
    render(<TextField id="name" label="Name" value="" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mostafa' } });
    expect(onChange).toHaveBeenCalledWith('Mostafa');
  });

  it('warns about Caps Lock on password fields and hides the warning on blur', () => {
    const onBlur = vi.fn();
    render(
      <TextField
        id="password"
        label="Password"
        type="password"
        value=""
        onChange={() => {}}
        onBlur={onBlur}
      />,
    );
    const input = screen.getByLabelText('Password');

    pressKey(input, true);
    expect(screen.getByText('Caps Lock is on.')).toBeTruthy();
    expect(input.getAttribute('aria-describedby')).toBe('password-caps');

    pressKey(input, false);
    expect(screen.queryByText('Caps Lock is on.')).toBeNull();

    pressKey(input, true);
    fireEvent.blur(input);
    expect(screen.queryByText('Caps Lock is on.')).toBeNull();
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('ignores Caps Lock on other fields and works without an onBlur handler', () => {
    render(<TextField id="email" label="Email" type="email" value="" onChange={() => {}} />);
    const input = screen.getByLabelText('Email');

    pressKey(input, true);
    fireEvent.blur(input);

    expect(screen.queryByText('Caps Lock is on.')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBeNull();
  });

  it('only offers show/hide on password fields that ask for it', () => {
    render(
      <TextField id="password" label="Password" type="password" value="" onChange={() => {}} />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
