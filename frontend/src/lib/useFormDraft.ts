import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const DRAFT_PREFIX = 'easygenerator.auth.draft.';

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    // Storage can be blocked (privacy settings, sandboxed frames).
    return null;
  }
}

function readDraft<T extends { [K in keyof T]: string }>(
  key: string,
  fields: readonly (keyof T)[],
): Partial<T> {
  try {
    const raw = storage()?.getItem(DRAFT_PREFIX + key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};

    const draft: Partial<T> = {};
    for (const field of fields) {
      const value = (parsed as Record<string, unknown>)[field as string];
      if (typeof value === 'string') draft[field] = value as T[keyof T];
    }
    return draft;
  } catch {
    return {};
  }
}

/**
 * Form state that survives a page refresh in this tab.
 *
 * Only the listed fields are kept, in sessionStorage, which the browser clears
 * when the tab closes. Never list a password field here.
 */
export function useFormDraft<T extends { [K in keyof T]: string }>(
  key: string,
  initialValues: T,
  persistedFields: readonly (keyof T)[],
): [T, Dispatch<SetStateAction<T>>, () => void] {
  const [values, setValues] = useState<T>(() => ({
    ...initialValues,
    ...readDraft<T>(key, persistedFields),
  }));

  useEffect(() => {
    const store = storage();
    if (!store) return;
    const draft: Record<string, string> = {};
    for (const field of persistedFields) {
      if (values[field]) draft[field as string] = values[field];
    }
    try {
      if (Object.keys(draft).length > 0) {
        store.setItem(DRAFT_PREFIX + key, JSON.stringify(draft));
      } else {
        store.removeItem(DRAFT_PREFIX + key);
      }
    } catch {
      // Quota or privacy errors only cost the convenience, never the form.
    }
    // persistedFields is a constant list at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, values]);

  const clearDraft = useCallback(() => {
    try {
      storage()?.removeItem(DRAFT_PREFIX + key);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  }, [key]);

  return [values, setValues, clearDraft];
}
