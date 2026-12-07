import type { ReactNode } from 'react';
import { SOURCE_URL } from '../lib/site';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { Logo } from './Logo';

interface AuthLayoutProps {
  /** Page name for the browser tab, e.g. "Sign in". */
  title: string;
  /** Wider card for content pages such as the application page. */
  wide?: boolean;
  children: ReactNode;
}

/** The centred card every page uses, with the brand above and the footer below. */
export function AuthLayout({ title, wide = false, children }: AuthLayoutProps) {
  useDocumentTitle(title);

  return (
    <div className="auth-layout">
      <header className="site-header">
        <Logo />
      </header>

      <main className={wide ? 'auth-card auth-card--wide' : 'auth-card'}>{children}</main>

      <footer className="site-footer">
        <p>
          A technical assessment project, not an official Easygenerator product.{' '}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer noopener">
            Source on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
