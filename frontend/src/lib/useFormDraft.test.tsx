// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFormDraft } from './useFormDraft';

const KEY = 'easygenerator.auth.draft.test';
const INITIAL = { name: '', email: '', password: '' };
const PERSISTED = ['name', 'email'] as const;

function renderDraft() {
  return renderHook(() => useFormDraft('test', INITIAL, PERSISTED));
}

describe('useFormDraft', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('saves only the listed fields and restores them on the next render', () => {
    const first = renderDraft();
    act(() => first.result.current[1]({ name: 'Mostafa', email: 'm@example.com', password: 'x' }));
    first.unmount();

    expect(JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}')).toEqual({
      name: 'Mostafa',
      email: 'm@example.com',
    });
    expect(renderDraft().result.current[0]).toEqual({
      name: 'Mostafa',
      email: 'm@example.com',
      password: '',
    });
  });

  it('removes the draft when every saved field is emptied', () => {
    const { result } = renderDraft();
    act(() => result.current[1]({ ...INITIAL, name: 'Mostafa' }));
    act(() => result.current[1](INITIAL));

    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('clears the draft on request', () => {
    const { result } = renderDraft();
    act(() => result.current[1]({ ...INITIAL, email: 'm@example.com' }));
    act(() => result.current[2]());

    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('ignores stored drafts that are not usable', () => {
    for (const stored of ['{broken', '42', 'null', JSON.stringify({ name: 7, email: 'ok@x.io' })]) {
      window.sessionStorage.setItem(KEY, stored);
      const { result, unmount } = renderDraft();
      expect(result.current[0].name).toBe('');
      unmount();
    }
  });

  it('keeps working when storage refuses to save or delete', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    const { result } = renderDraft();
    act(() => result.current[1]({ ...INITIAL, name: 'Mostafa' }));
    act(() => result.current[1](INITIAL));
    act(() => result.current[2]());

    expect(result.current[0]).toEqual(INITIAL);
  });

  it('works as a plain form state when session storage is blocked', () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });

    try {
      const { result } = renderDraft();
      act(() => result.current[1]({ ...INITIAL, name: 'Mostafa' }));
      act(() => result.current[2]());
      expect(result.current[0].name).toBe('Mostafa');
    } finally {
      Object.defineProperty(window, 'sessionStorage', descriptor as PropertyDescriptor);
    }
  });
});
