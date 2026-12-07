import { useEffect } from 'react';
import { SITE_NAME } from './site';

/** Sets the browser tab title, e.g. "Sign in · Auth Module". */
export function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = `${pageTitle} · ${SITE_NAME}`;
  }, [pageTitle]);
}
