import { QueryClient } from '@tanstack/react-query';
import type { UserProfile } from '../features/auth/useAuth';

export const QUERY_STALE_TIME_MS = 60_000; // 60 seconds
export const QUERY_GC_TIME_MS = 30 * 60_000; // 30 minutes

const CACHED_PROFILE_KEY = 'meety-cached-profile';
const ACTIVE_TAB_KEY = 'meety-active-tab';
const SELECTED_CONVERSATION_KEY = 'meety-selected-conversation';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        gcTime: QUERY_GC_TIME_MS,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: 1,
      },
    },
  });
}

export function readCachedProfile(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHED_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && typeof parsed.id === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedProfile(profile: UserProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile) {
      window.localStorage.removeItem(CACHED_PROFILE_KEY);
    } else {
      window.localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function readSavedNavState(): {
  activeTab: 'meet' | 'chats' | 'people' | 'settings';
  selectedConversationId: string | null;
} {
  if (typeof window === 'undefined') {
    return { activeTab: 'meet', selectedConversationId: null };
  }
  try {
    const tab = window.localStorage.getItem(ACTIVE_TAB_KEY);
    const activeTab =
      tab === 'meet' || tab === 'chats' || tab === 'people' || tab === 'settings'
        ? tab
        : 'meet';
    const selectedConversationId = window.localStorage.getItem(
      SELECTED_CONVERSATION_KEY,
    );
    return {
      activeTab,
      selectedConversationId: selectedConversationId || null,
    };
  } catch {
    return { activeTab: 'meet', selectedConversationId: null };
  }
}

export function writeSavedActiveTab(
  tab: 'meet' | 'chats' | 'people' | 'settings',
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_TAB_KEY, tab);
  } catch {
    // Ignore storage errors
  }
}

export function writeSavedConversationId(id: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (id) {
      window.localStorage.setItem(SELECTED_CONVERSATION_KEY, id);
    } else {
      window.localStorage.removeItem(SELECTED_CONVERSATION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAllSavedAppCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k === CACHED_PROFILE_KEY ||
          k === ACTIVE_TAB_KEY ||
          k === SELECTED_CONVERSATION_KEY ||
          k === 'meety_session_started_at' ||
          k.startsWith('meety-draft-') ||
          k.startsWith('meety-outbox-') ||
          k.startsWith('meety-cache-'))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
