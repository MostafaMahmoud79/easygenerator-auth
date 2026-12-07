import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="auth-layout">
      <main className="auth-card">
        <header className="auth-card__header">
          <p className="auth-card__eyebrow">404</p>
          <h1 className="auth-card__title">Page not found</h1>
          <p className="auth-card__subtitle">The page you asked for does not exist.</p>
        </header>
        <p className="auth-card__footer">
          <Link to="/app">Go to the application</Link>
        </p>
      </main>
    </div>
  );
}
