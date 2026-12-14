import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  bookSession,
  cancelSession,
  completeSession,
  createSkillOffer,
  getMemberBalance,
  getMemberById,
  getMemberLedger,
  getMemberStats,
  submitRating,
} from '../domain/engine';
import { fetchNeonState, NeonClientAction, postNeonAction } from '../domain/neonClient';
import {
  loadAppState,
  loadThemeMode,
  resetAppState,
  saveAppState,
  saveThemeMode,
  ThemeMode,
} from '../domain/storage';
import {
  fetchStateFromSupabase,
  replaceAllSupabaseState,
  syncBookingToSupabase,
  syncCancellationToSupabase,
  syncCompletionToSupabase,
  syncNewOfferToSupabase,
  syncRatingToSupabase,
} from '../domain/supabaseSync';
import { ActionResult, AppState, Booking, LedgerEntry, Member, SkillOffer, Transaction } from '../domain/types';
import { isSupabaseConfigured } from '../lib/supabase';

export type NavSection =
  | 'overview'
  | 'marketplace'
  | 'wallet'
  | 'booking'
  | 'sessions'
  | 'mentor';

export const NAV_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  marketplace: 'Skill Marketplace',
  wallet: 'Credit Wallet',
  booking: 'Session Booking',
  sessions: 'My Sessions',
  mentor: 'Mentor Desk',
};

export type DbProvider = 'neon' | 'supabase' | 'local';
export type DbConnectionStatus = 'local-only' | 'syncing' | 'connected' | 'error';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface SkillSwapContextValue {
  state: AppState;
  activeMember: Member;
  balance: number;
  stats: ReturnType<typeof getMemberStats>;
  ledger: LedgerEntry[];
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedBookingOfferId: string | null;
  setSelectedBookingOfferId: (offerId: string | null) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  dbProvider: DbProvider;
  dbStatus: DbConnectionStatus;
  dbError: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  switchMember: (memberId: string) => void;
  goToBookOffer: (offerId: string) => void;
  performBookSession: (offerId: string, slotId: string) => ActionResult;
  performCancelSession: (bookingId: string) => ActionResult;
  performCompleteSession: (bookingId: string) => ActionResult;
  performSubmitRating: (bookingId: string, rating: number) => ActionResult;
  performCreateOffer: (input: {
    title: string;
    category: string;
    description: string;
    level: string;
    duration: number;
    creditCost: number;
    slotStartTimes: string[];
  }) => ActionResult;
  performResetDemo: () => void;
}

const SkillSwapContext = createContext<SkillSwapContextValue | null>(null);

export const SkillSwapProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('offer')) return 'booking';
      if (params.get('section') === 'marketplace') return 'marketplace';
    }
    return 'overview';
  });
  const [selectedBookingOfferId, setSelectedBookingOfferId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('offer');
    }
    return null;
  });
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [dbProvider, setDbProvider] = useState<DbProvider>('local');
  const [dbStatus, setDbStatus] = useState<DbConnectionStatus>('local-only');
  const [dbError, setDbError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    saveThemeMode(theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
  }, [theme]);

  // Hydrate from Neon (/api/state) first, else Supabase, else localStorage
  useEffect(() => {
    let cancelled = false;

    async function initRemoteDb() {
      setDbStatus('syncing');
      const neonRes = await fetchNeonState(state.activeMemberId);
      if (cancelled) return;

      if (neonRes.configured) {
        setDbProvider('neon');
        if (neonRes.ok) {
          setState(neonRes.state);
          setDbStatus('connected');
          setDbError(null);
        } else {
          setDbStatus('error');
          setDbError(neonRes.error);
        }
        return;
      }

      if (isSupabaseConfigured()) {
        setDbProvider('supabase');
        const supaRes = await fetchStateFromSupabase(state.activeMemberId);
        if (cancelled) return;
        if (supaRes.ok) {
          setState(supaRes.state);
          setDbStatus('connected');
          setDbError(null);
        } else {
          setDbStatus('error');
          setDbError(supaRes.error);
        }
        return;
      }

      setDbProvider('local');
      setDbStatus('local-only');
    }

    void initRemoteDb();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const syncWithNeon = useCallback(
    (payload: NeonClientAction) => {
      if (dbProvider !== 'neon') return;
      setDbStatus('syncing');
      void postNeonAction(payload).then((res) => {
        if (res.ok) {
          setState((prev) => ({ ...res.state, activeMemberId: prev.activeMemberId }));
          setDbStatus('connected');
          setDbError(null);
        } else {
          setDbStatus('error');
          setDbError(res.error);
          pushToast({
            kind: 'error',
            title: 'Neon Sync Warning',
            description: res.error,
          });
        }
      });
    },
    [dbProvider, pushToast]
  );

  const syncWithSupabase = useCallback(
    (task: Promise<{ ok: boolean; error?: string }>) => {
      if (dbProvider !== 'supabase') return;
      setDbStatus('syncing');
      void task.then((res) => {
        if (res.ok) {
          setDbStatus('connected');
          setDbError(null);
        } else {
          setDbStatus('error');
          setDbError(res.error ?? 'Failed to sync with Supabase');
          pushToast({
            kind: 'error',
            title: 'Supabase Sync Warning',
            description: res.error ?? 'Saved locally, but remote Supabase sync failed.',
          });
        }
      });
    },
    [dbProvider, pushToast]
  );

  const activeMember = useMemo(
    () => getMemberById(state, state.activeMemberId) ?? state.members[0],
    [state]
  );

  const balance = useMemo(
    () => getMemberBalance(state, activeMember.id),
    [state, activeMember.id]
  );

  const stats = useMemo(
    () => getMemberStats(state, activeMember.id),
    [state, activeMember.id]
  );

  const ledger = useMemo(
    () => getMemberLedger(state, activeMember.id),
    [state, activeMember.id]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const switchMember = useCallback(
    (memberId: string) => {
      const target = getMemberById(state, memberId);
      if (!target) return;
      setState((prev) => ({ ...prev, activeMemberId: memberId }));
      pushToast({
        kind: 'info',
        title: `Switched to ${target.name}`,
        description: `Viewing ${target.name}'s independent wallet, sessions, and Mentor Desk.`,
      });
    },
    [state, pushToast]
  );

  const goToBookOffer = useCallback((offerId: string) => {
    setSelectedBookingOfferId(offerId);
    setActiveSection('booking');
  }, []);

  const performBookSession = useCallback(
    (offerId: string, slotId: string): ActionResult => {
      const result = bookSession(state, {
        learnerId: activeMember.id,
        offerId,
        slotId,
      });
      if (result.ok) {
        setState(result.state);
        const data = result.data as { booking: Booking; transaction: Transaction };
        syncWithNeon({ type: 'book', learnerId: activeMember.id, offerId, slotId });
        syncWithSupabase(syncBookingToSupabase(data.booking, data.transaction, result.state));
        pushToast({
          kind: 'success',
          title: 'Session Booked',
          description: result.message,
        });
      } else {
        pushToast({
          kind: 'error',
          title: 'Booking Blocked',
          description: result.error,
        });
      }
      return result;
    },
    [state, activeMember.id, pushToast, syncWithNeon, syncWithSupabase]
  );

  const performCancelSession = useCallback(
    (bookingId: string): ActionResult => {
      const result = cancelSession(state, {
        actorId: activeMember.id,
        bookingId,
      });
      if (result.ok) {
        setState(result.state);
        const data = result.data as { booking: Booking; transaction: Transaction };
        syncWithNeon({ type: 'cancel', actorId: activeMember.id, bookingId });
        syncWithSupabase(syncCancellationToSupabase(data.booking, data.transaction, result.state));
        pushToast({
          kind: 'success',
          title: 'Session Cancelled',
          description: result.message,
        });
      } else {
        pushToast({
          kind: 'error',
          title: 'Cancellation Failed',
          description: result.error,
        });
      }
      return result;
    },
    [state, activeMember.id, pushToast, syncWithNeon, syncWithSupabase]
  );

  const performCompleteSession = useCallback(
    (bookingId: string): ActionResult => {
      const result = completeSession(state, {
        actorId: activeMember.id,
        bookingId,
      });
      if (result.ok) {
        setState(result.state);
        const data = result.data as { booking: Booking; transaction: Transaction };
        syncWithNeon({ type: 'complete', actorId: activeMember.id, bookingId });
        syncWithSupabase(syncCompletionToSupabase(data.booking, data.transaction, result.state));
        pushToast({
          kind: 'success',
          title: 'Session Completed',
          description: result.message,
        });
      } else {
        pushToast({
          kind: 'error',
          title: 'Cannot Complete Session',
          description: result.error,
        });
      }
      return result;
    },
    [state, activeMember.id, pushToast, syncWithNeon, syncWithSupabase]
  );

  const performSubmitRating = useCallback(
    (bookingId: string, rating: number): ActionResult => {
      const result = submitRating(state, {
        actorId: activeMember.id,
        bookingId,
        rating,
      });
      if (result.ok) {
        setState(result.state);
        const data = result.data as { booking: Booking };
        syncWithNeon({ type: 'rate', actorId: activeMember.id, bookingId, rating });
        syncWithSupabase(syncRatingToSupabase(data.booking));
        pushToast({
          kind: 'success',
          title: 'Rating Recorded',
          description: result.message,
        });
      } else {
        pushToast({
          kind: 'error',
          title: 'Rating Rejected',
          description: result.error,
        });
      }
      return result;
    },
    [state, activeMember.id, pushToast, syncWithNeon, syncWithSupabase]
  );

  const performCreateOffer = useCallback(
    (input: {
      title: string;
      category: string;
      description: string;
      level: string;
      duration: number;
      creditCost: number;
      slotStartTimes: string[];
    }): ActionResult => {
      const result = createSkillOffer(state, {
        mentorId: activeMember.id,
        ...input,
      });
      if (result.ok) {
        setState(result.state);
        const data = result.data as { offer: SkillOffer };
        syncWithNeon({ type: 'create_offer', mentorId: activeMember.id, ...input });
        syncWithSupabase(syncNewOfferToSupabase(data.offer, result.state));
        pushToast({
          kind: 'success',
          title: 'Skill Offer Created',
          description: result.message,
        });
      } else {
        pushToast({
          kind: 'error',
          title: 'Invalid Offer Details',
          description: result.error,
        });
      }
      return result;
    },
    [state, activeMember.id, pushToast, syncWithNeon, syncWithSupabase]
  );

  const performResetDemo = useCallback(() => {
    const fresh = resetAppState();
    setState(fresh);
    setSelectedBookingOfferId(null);
    setGlobalSearchQuery('');
    syncWithNeon({ type: 'reset', activeMemberId: fresh.activeMemberId });
    syncWithSupabase(replaceAllSupabaseState(fresh));
    pushToast({
      kind: 'info',
      title: 'Demo Data Reset',
      description: 'All members, 10-credit starting balances, offers, bookings, and ledgers have been restored.',
    });
  }, [pushToast, syncWithNeon, syncWithSupabase]);

  const value: SkillSwapContextValue = {
    state,
    activeMember,
    balance,
    stats,
    ledger,
    activeSection,
    setActiveSection,
    selectedBookingOfferId,
    setSelectedBookingOfferId,
    globalSearchQuery,
    setGlobalSearchQuery,
    theme,
    toggleTheme,
    dbProvider,
    dbStatus,
    dbError,
    toasts,
    dismissToast,
    pushToast,
    switchMember,
    goToBookOffer,
    performBookSession,
    performCancelSession,
    performCompleteSession,
    performSubmitRating,
    performCreateOffer,
    performResetDemo,
  };

  return <SkillSwapContext.Provider value={value}>{children}</SkillSwapContext.Provider>;
};

export function useSkillSwap(): SkillSwapContextValue {
  const ctx = useContext(SkillSwapContext);
  if (!ctx) {
    throw new Error('useSkillSwap must be used within SkillSwapProvider');
  }
  return ctx;
}
