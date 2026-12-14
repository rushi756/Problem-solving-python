import { createSeedState } from './seed';
import { AppState } from './types';

export const STORAGE_KEY = 'skillswap_app_state_v1';
export const THEME_STORAGE_KEY = 'skillswap_theme_v1';

export type ThemeMode = 'dark' | 'light';

function isValidAppState(candidate: unknown): candidate is AppState {
  if (!candidate || typeof candidate !== 'object') return false;
  const s = candidate as Partial<AppState>;
  return (
    s.version === 1 &&
    typeof s.activeMemberId === 'string' &&
    Array.isArray(s.members) &&
    s.members.length > 0 &&
    Array.isArray(s.offers) &&
    Array.isArray(s.bookings) &&
    Array.isArray(s.transactions) &&
    typeof s.nextBookingSeq === 'number' &&
    typeof s.nextTxnSeq === 'number' &&
    typeof s.nextOfferSeq === 'number' &&
    typeof s.nextSlotSeq === 'number' &&
    s.members.some((m) => m.id === s.activeMemberId)
  );
}

export function loadAppState(now: number = Date.now()): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createSeedState(now);
      saveAppState(initial);
      return initial;
    }
    const parsed: unknown = JSON.parse(raw);
    if (isValidAppState(parsed)) {
      return parsed;
    }
    // Recover safely from corrupted or outdated storage
    const fallback = createSeedState(now);
    saveAppState(fallback);
    return fallback;
  } catch {
    return createSeedState(now);
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully in memory
  }
}

export function resetAppState(now: number = Date.now()): AppState {
  const fresh = createSeedState(now);
  saveAppState(fresh);
  return fresh;
}

export function loadThemeMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemeMode(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}
