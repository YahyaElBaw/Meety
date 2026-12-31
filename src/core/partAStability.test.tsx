// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  QUERY_GC_TIME_MS,
  QUERY_STALE_TIME_MS,
  clearAllSavedAppCache,
  createAppQueryClient,
  writeCachedProfile,
} from './queryPersistence';

type AuthCallback = (event: string, session: unknown) => void;
let capturedAuthCallback: AuthCallback | null = null;

vi.mock('../features/pwa/usePwaUpdate', () => ({
  usePwaUpdate: () => ({
    updateReady: false,
    applyUpdate: vi.fn(),
    dismissUpdate: vi.fn(),
  }),
}));

vi.mock('../features/auth/supabase', () => {
  const mockSession = {
    access_token: 'token-1',
    user: { id: 'user-1', email: 'yahya@example.com' },
  };
  return {
    getPublicConfig: () => ({
      supabaseUrl: 'https://example.supabase.co',
      supabasePublishableKey: 'pk_test',
      livekitUrl: 'wss://livekit.example.com',
      vapidPublicKey: '',
    }),
    getSupabaseClient: () => ({
      auth: {
        getSession: vi.fn(async () => ({ data: { session: mockSession } })),
        onAuthStateChange: vi.fn((cb: AuthCallback) => {
          capturedAuthCallback = cb;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
        signOut: vi.fn(async () => ({ error: null })),
      },
      channel: vi.fn(() => ({
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn().mockReturnThis(),
        track: vi.fn(async () => 'ok'),
      })),
      removeChannel: vi.fn(),
    }),
    invokeAuthedApi: vi.fn(async (fn: string) => {
      if (fn === 'profile-api') {
        return {
          profile: {
            id: 'user-1',
            username: 'yahya',
            displayName: 'Yahya',
            avatarPath: null,
            avatarUrl: null,
          },
        };
      }
      if (fn === 'chat-api') return { conversations: [] };
      if (fn === 'meetings-api') return { meetings: [], waitingGuests: [] };
      if (fn === 'contacts-api') return { contacts: [], incoming: [], outgoing: [], blocked: [] };
      if (fn === 'calls-api') return { calls: [] };
      return {};
    }),
  };
});

import App from '../App';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', {
    value: storage,
    configurable: true,
  });
}

describe('Part A: App stability without unexpected reloads or remounts', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    capturedAuthCallback = null;
    writeCachedProfile({
      id: 'user-1',
      username: 'yahya',
      display_name: 'Yahya',
      avatar_path: null,
      avatar_url: null,
    });
    window.localStorage.setItem('sb-example-auth-token', 'cached-token');
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__MEETY_SHELL_MARKER__;
  });

  it('configures QueryClient with 60s staleTime, 30m gcTime, and refetchOnWindowFocus=false', () => {
    const client = createAppQueryClient();
    const defaults = client.getDefaultOptions().queries;
    expect(defaults?.staleTime).toBe(QUERY_STALE_TIME_MS);
    expect(defaults?.gcTime).toBe(QUERY_GC_TIME_MS);
    expect(defaults?.refetchOnWindowFocus).toBe(false);
  });

  it('keeps window marker and AppShell mounted across tabs, focus, and repeated SIGNED_IN for same user', async () => {
    (window as unknown as Record<string, unknown>).__MEETY_SHELL_MARKER__ = 'alive';

    render(<App />);

    // AppShell appears immediately from cached profile without full-page skeleton
    const initialShell = await screen.findByTestId('app-shell');
    expect(initialShell).toBeTruthy();

    // Visit all tabs
    for (const label of ['Chats', 'People', 'Settings', 'Meet']) {
      const buttons = screen.getAllByRole('button', { name: label });
      fireEvent.click(buttons[0]);
      expect(screen.getByTestId('app-shell')).toBe(initialShell);
    }

    // Simulate window focus and repeated SIGNED_IN for the same user
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      capturedAuthCallback?.('SIGNED_IN', {
        access_token: 'token-2',
        user: { id: 'user-1', email: 'yahya@example.com' },
      });
    });

    expect(
      (window as unknown as Record<string, unknown>).__MEETY_SHELL_MARKER__,
    ).toBe('alive');
    expect(screen.getByTestId('app-shell')).toBe(initialShell);
  });

  it('clears saved non-sensitive cache on sign-out', () => {
    window.localStorage.setItem('meety-draft-conv-1', 'hello');
    window.localStorage.setItem('meety-active-tab', 'chats');
    clearAllSavedAppCache();
    expect(window.localStorage.getItem('meety-draft-conv-1')).toBeNull();
    expect(window.localStorage.getItem('meety-active-tab')).toBeNull();
    expect(window.localStorage.getItem('meety-cached-profile')).toBeNull();
  });
});
