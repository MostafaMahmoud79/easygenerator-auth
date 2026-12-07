import type { ReactNode } from 'react';

interface AlertProps {
  /** `error` interrupts screen readers; `info` is announced politely. */
  tone?: 'error' | 'info';
  children: ReactNode;
}

export function Alert({ tone = 'error', children }: AlertProps) {
  return (
    <div
      className={tone === 'info' ? 'alert alert--info' : 'alert'}
      role={tone === 'info' ? 'status' : 'alert'}
    >
      {children}
    </div>
  );
}
