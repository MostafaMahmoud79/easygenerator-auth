// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { AuthContext } from '../auth/auth-context';
import type { AuthContextValue } from '../auth/auth-context';
import { ApplicationPage } from './ApplicationPage';
import { NotFoundPage } from './NotFoundPage';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: 'anonymous',
    user: null,
    sessionEnded: false,
    signIn: vi.fn().mockResolvedValue(undefined),
    signUp: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderPage(page: ReactNode, auth: AuthContextValue, path = '/') {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="/app" element={<p>Application</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('pages', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(cleanup);

  describe('ApplicationPage', () => {
    it('shows placeholders while no profile is loaded', () => {
      renderPage(<ApplicationPage />, authValue());

      expect(screen.queryByText(/You are signed in as/)).toBeNull();
      expect(screen.getAllByText('—')).toHaveLength(3);
    });

    it('shows the sign-up date in an unambiguous format', () => {
      renderPage(
        <ApplicationPage />,
        authValue({
          status: 'authenticated',
          user: {
            id: '1',
            name: 'Mostafa',
            email: 'mostafa@example.com',
            createdAt: '2026-12-07T12:00:00.000Z',
          },
        }),
      );

      expect(screen.getByText('7 Dec 2026')).toBeTruthy();
    });

    it('shows a dash for a profile without a sign-up date', () => {
      renderPage(
        <ApplicationPage />,
        authValue({
          status: 'authenticated',
          user: { id: '1', name: 'Mostafa', email: 'mostafa@example.com', createdAt: '' },
        }),
      );

      expect(screen.getByText('Mostafa', { selector: 'dd' })).toBeTruthy();
      expect(screen.getAllByText('—')).toHaveLength(1);
    });

    it('disables the button while signing out', async () => {
      let finish!: () => void;
      const signOut = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
      renderPage(<ApplicationPage />, authValue({ signOut }));

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
      const busy = screen.getByRole('button', { name: 'Signing out…' }) as HTMLButtonElement;
      expect(busy.disabled).toBe(true);

      finish();
      await screen.findByRole('button', { name: 'Log out' });
    });
  });

  it('NotFoundPage links back to the application', () => {
    renderPage(<NotFoundPage />, authValue(), '/missing');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to the application' }).getAttribute('href')).toBe(
      '/app',
    );
  });

  describe('SignInPage', () => {
    it('validates a field when the user leaves it', () => {
      renderPage(<SignInPage />, authValue());

      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } });
      fireEvent.blur(screen.getByLabelText('Email'));

      expect(screen.getByRole('alert').textContent).toMatch(/email/i);

      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'mostafa@example.com' },
      });
      fireEvent.blur(screen.getByLabelText('Email'));
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('focuses the password when only the password is missing', () => {
      const auth = authValue();
      renderPage(<SignInPage />, auth);

      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'mostafa@example.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

      expect(document.activeElement?.id).toBe('password');
      expect(auth.signIn).not.toHaveBeenCalled();
    });
  });

  describe('SignUpPage', () => {
    function fillIn() {
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mostafa Mahmoud' } });
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: ' mostafa@example.com ' },
      });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Str0ng!Pass' } });
    }

    it('validates a field when the user leaves it', () => {
      renderPage(<SignUpPage />, authValue());

      fireEvent.blur(screen.getByLabelText('Name'));

      expect(screen.getByRole('alert').textContent).toMatch(/name/i);

      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mostafa Mahmoud' } });
      fireEvent.blur(screen.getByLabelText('Name'));
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('creates the account with trimmed values and opens the application', async () => {
      const auth = authValue();
      renderPage(<SignUpPage />, auth);

      fillIn();
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

      expect(await screen.findByText('Application')).toBeTruthy();
      expect(auth.signUp).toHaveBeenCalledWith({
        name: 'Mostafa Mahmoud',
        email: 'mostafa@example.com',
        password: 'Str0ng!Pass',
      });
      expect(window.sessionStorage.length).toBe(0);
    });

    it('shows other API errors as a banner', async () => {
      const signUp = vi.fn().mockRejectedValue(new ApiError('Service unavailable.', 503));
      renderPage(<SignUpPage />, authValue({ signUp }));

      fillIn();
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

      await waitFor(() =>
        expect(screen.getByRole('alert').textContent).toContain('Service unavailable.'),
      );
    });
  });
});
