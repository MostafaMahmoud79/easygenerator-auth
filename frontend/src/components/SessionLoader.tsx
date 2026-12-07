import { useDocumentTitle } from '../lib/useDocumentTitle';
import { Logo } from './Logo';

export function SessionLoader() {
  useDocumentTitle('Loading');

  return (
    <div className="auth-layout">
      <header className="site-header">
        <Logo />
      </header>
      <p className="session-loader" role="status">
        <span className="spinner" aria-hidden="true" />
        Checking your session…
      </p>
    </div>
  );
}
