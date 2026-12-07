import { useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { AuthLayout } from '../components/AuthLayout';

// A fixed, unambiguous format ("7 Dec 2026"): 7/12/2026 reads as 12 July in the US.
const MEMBER_SINCE_FORMAT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
};

export function ApplicationPage() {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AuthLayout title="Welcome" wide>
      <header className="auth-card__header">
        <p className="auth-card__eyebrow">Signed in</p>
        <h1 className="auth-card__title">Welcome to the application.</h1>
        {user ? (
          <p className="auth-card__subtitle">
            You are signed in as <strong>{user.name}</strong> ({user.email}).
          </p>
        ) : null}
      </header>

      <div className="panel">
        <p className="panel__text">
          This page is only reachable with a valid session. The profile below was loaded from the
          protected <code>GET /api/v1/auth/me</code> endpoint.
        </p>
        <dl className="details">
          <div className="details__row">
            <dt>Name</dt>
            <dd>{user?.name ?? '—'}</dd>
          </div>
          <div className="details__row">
            <dt>Email</dt>
            <dd>{user?.email ?? '—'}</dd>
          </div>
          <div className="details__row">
            <dt>Member since</dt>
            <dd>
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString('en-GB', MEMBER_SINCE_FORMAT)
                : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <button
        className="button button--secondary"
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
      >
        {signingOut ? 'Signing out…' : 'Log out'}
      </button>
    </AuthLayout>
  );
}
