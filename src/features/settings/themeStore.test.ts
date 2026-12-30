import { beforeEach, describe, expect, it } from 'vitest';
import { applyThemeToDocument, useThemeStore } from './themeStore';

describe('themeStore', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    if (typeof window.localStorage?.clear === 'function') {
      window.localStorage.clear();
    }
  });

  it('applies light and dark attributes and removes for system', () => {
    applyThemeToDocument('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    applyThemeToDocument('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    applyThemeToDocument('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('persists theme choice in store', () => {
    useThemeStore.getState().setTheme('dark');
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
