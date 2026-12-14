import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Store,
  Wallet,
  CalendarPlus,
  CalendarCheck,
  GraduationCap,
  Search,
  Bell,
  Sun,
  Moon,
  RotateCcw,
  ChevronDown,
  Menu,
  X,
  Sparkles,
  AlertTriangle,
  Check,
  Database,
} from 'lucide-react';
import { NAV_TITLES, NavSection, useSkillSwap } from '../context/SkillSwapContext';
import { getMemberBalance } from '../domain/engine';
import { formatDateTimeFull } from '../utils/format';
import { AnimatedNumber, AvatarBadge, RollNumberBadge, ToastStack } from './UIPrimitives';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'marketplace', label: 'Skill Marketplace', icon: Store },
  { id: 'wallet', label: 'Credit Wallet', icon: Wallet },
  { id: 'booking', label: 'Session Booking', icon: CalendarPlus },
  { id: 'sessions', label: 'My Sessions', icon: CalendarCheck },
  { id: 'mentor', label: 'Mentor Desk', icon: GraduationCap },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeMember,
    balance,
    stats,
    ledger,
    activeSection,
    setActiveSection,
    globalSearchQuery,
    setGlobalSearchQuery,
    theme,
    toggleTheme,
    dbProvider,
    dbStatus,
    dbError,
    toasts,
    dismissToast,
    switchMember,
    performResetDemo,
  } = useSkillSwap();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleGlobalSearchChange = (val: string) => {
    setGlobalSearchQuery(val);
    if (val.trim() && activeSection !== 'marketplace') {
      setActiveSection('marketplace');
    }
  };

  const recentNotifications = ledger.slice(0, 5);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="mb-5 flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl font-extrabold text-[#FFF9F9] shadow-md"
              style={{
                background: 'linear-gradient(135deg, #D97274 0%, #B34346 100%)',
              }}
            >
              S
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  SkillSwap
                </span>
              </div>
              <p className="text-[10px] leading-tight" style={{ color: 'var(--text-secondary)' }}>
                Time-Credit Exchange
              </p>
            </div>
          </div>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="rounded-lg p-1.5 hover:bg-white/10"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Demo Mode Indicator */}
        <div
          className="mb-3 rounded-xl px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--accent-violet-dim)',
            border: '1px solid rgba(51, 92, 103, 0.24)',
          }}
        >
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--accent-violet)' }}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>Demo Mode Active</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
            No sign-in required. Switch members anytime; state persists locally.
          </p>
        </div>

        {/* Database Status (Neon / Supabase / Local) */}
        <div
          className="mb-5 rounded-xl px-3 py-2 text-[11px]"
          style={{
            backgroundColor:
              dbStatus === 'connected'
                ? 'var(--accent-lime-dim)'
                : dbStatus === 'error'
                  ? 'rgba(244, 63, 94, 0.12)'
                  : 'var(--bg-card)',
            border:
              dbStatus === 'connected'
                ? '1px solid rgba(200, 85, 88, 0.36)'
                : dbStatus === 'error'
                  ? '1px solid rgba(185, 28, 28, 0.4)'
                  : '1px solid var(--border-subtle)',
          }}
          title={dbError ?? undefined}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <Database
              className="h-3.5 w-3.5 shrink-0"
              style={{
                color:
                  dbStatus === 'connected'
                    ? 'var(--accent-lime)'
                    : dbStatus === 'error'
                      ? '#F87171'
                      : 'var(--text-secondary)',
              }}
            />
            <span>
              {dbStatus === 'connected'
                ? `${dbProvider === 'neon' ? 'Neon Postgres' : 'Supabase'} Connected`
                : dbStatus === 'syncing'
                  ? 'Connecting Database...'
                  : dbStatus === 'error'
                    ? 'Database Error'
                    : 'Local Storage Mode'}
            </span>
          </div>
          <p className="mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
            {dbStatus === 'connected'
              ? `${dbProvider === 'neon' ? 'Neon serverless Postgres' : 'Supabase'} sync active.`
              : dbStatus === 'error'
                ? dbError ?? 'Check .env DATABASE_URL.'
                : 'Add DATABASE_URL in .env for Neon.'}
          </p>
        </div>

        {/* Navigation */}
        <nav aria-label="Primary modules" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileDrawerOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active ? 'shadow-sm' : 'hover:bg-[#C85558]/[0.07]'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-lime-dim)',
                        color: 'var(--accent-lime)',
                        border: '1px solid rgba(200, 85, 88, 0.32)',
                      }
                    : {
                        color: 'var(--text-secondary)',
                        border: '1px solid transparent',
                      }
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'sessions' && stats.activeBookingsCount > 0 && (
                  <span
                    className="font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-violet-dim)',
                      color: 'var(--accent-violet)',
                    }}
                  >
                    {stats.activeBookingsCount}/3
                  </span>
                )}
                {item.id === 'mentor' && stats.upcomingTeachingCount > 0 && (
                  <span
                    className="font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-lime-dim)',
                      color: 'var(--accent-lime)',
                    }}
                  >
                    {stats.upcomingTeachingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer: Profile, Theme, Reset */}
      <div className="mt-6 space-y-2.5 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="ss-surface flex items-center gap-2.5 rounded-xl p-2.5">
          <AvatarBadge member={activeMember} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {activeMember.name}
            </p>
            <p className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {activeMember.role}
            </p>
          </div>
          <span
            className="font-mono-num rounded-md px-2 py-0.5 text-xs font-bold"
            style={{
              backgroundColor: 'var(--accent-lime-dim)',
              color: 'var(--accent-lime)',
            }}
          >
            {balance}c
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="ss-surface flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium hover:opacity-90"
            style={{ color: 'var(--text-secondary)' }}
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-violet-500" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="ss-surface flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-600/10"
            title="Reset all demo data"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <p className="px-1 text-center text-[10px]" style={{ color: 'var(--text-muted)' }}>
          "Teach one hour. Learn one hour. Keep every credit honest."
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="sticky top-0 hidden h-screen w-64 shrink-0 border-r lg:block"
        style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            className="relative z-10 h-full w-72 max-w-[85vw] border-r shadow-2xl"
            style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md"
          style={{
            backgroundColor: theme === 'dark' ? 'rgba(253, 240, 240, 0.9)' : 'rgba(255, 245, 245, 0.94)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            {/* Left: Mobile Menu + Current Section */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="ss-surface inline-flex h-9 w-9 items-center justify-center rounded-xl lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display truncate text-base font-bold sm:text-lg">
                    {NAV_TITLES[activeSection]}
                  </h1>
                  <span
                    className="hidden rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-block"
                    style={{
                      backgroundColor: 'var(--accent-violet-dim)',
                      color: 'var(--accent-violet)',
                    }}
                  >
                    Demo
                  </span>
                </div>
                <p className="hidden text-xs sm:block" style={{ color: 'var(--text-secondary)' }}>
                  Peer Skill Exchange &amp; Time-Credit Platform
                </p>
              </div>
            </div>

            {/* Center: Search Shortcut */}
            <div className="relative hidden max-w-xs flex-1 md:block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                ref={searchInputRef}
                type="search"
                value={globalSearchQuery}
                onChange={(e) => handleGlobalSearchChange(e.target.value)}
                placeholder="Search skills or mentors..."
                className="ss-input w-full rounded-xl py-1.5 pr-12 pl-8 text-xs"
                aria-label="Quick search marketplace"
              />
              <kbd
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border px-1.5 py-0.5 text-[10px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                ⌘K
              </kbd>
            </div>

            {/* Right: Notification + Balance + Demo Member Switcher */}
            <div className="flex items-center gap-2">
              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="ss-surface relative inline-flex h-9 w-9 items-center justify-center rounded-xl hover:opacity-90"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" style={{ color: 'var(--text-secondary)' }} />
                  {recentNotifications.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#C85558]" />
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="ss-card absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-3 shadow-2xl animate-view-enter"
                    role="dialog"
                    aria-label="Recent activity notifications"
                  >
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold">Activity for {activeMember.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSection('wallet');
                          setNotifOpen(false);
                        }}
                        className="text-[11px] font-medium hover:underline"
                        style={{ color: 'var(--accent-lime)' }}
                      >
                        Full ledger
                      </button>
                    </div>
                    {recentNotifications.length === 0 ? (
                      <p className="px-1 py-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                        No transactions recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {recentNotifications.map((tx) => (
                          <div key={tx.id} className="ss-surface rounded-xl px-2.5 py-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium">{tx.description}</span>
                              <span
                                className="font-mono-num shrink-0 font-semibold"
                                style={{
                                  color: tx.amount >= 0 ? 'var(--accent-lime)' : '#F87171',
                                }}
                              >
                                {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}c
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {tx.type} · {formatDateTimeFull(tx.timestamp)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Wallet Balance Pill */}
              <button
                type="button"
                onClick={() => setActiveSection('wallet')}
                className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-lime-dim)',
                  border: '1px solid rgba(200, 85, 88, 0.32)',
                  color: 'var(--accent-lime)',
                }}
                title="View Credit Wallet"
              >
                <Wallet className="h-3.5 w-3.5" />
                <AnimatedNumber value={balance} />
                <span className="hidden sm:inline">credits</span>
              </button>

              {/* Demo Member Switcher */}
              <div className="relative" ref={switcherRef}>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((o) => !o)}
                  className="ss-surface flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium hover:opacity-95"
                  aria-haspopup="listbox"
                  aria-expanded={switcherOpen}
                  data-testid="member-switcher-button"
                >
                  <AvatarBadge member={activeMember} size="sm" />
                  <span className="font-semibold">{activeMember.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </button>

                {switcherOpen && (
                  <div
                    className="ss-card absolute right-0 mt-2 w-72 rounded-2xl p-2 shadow-2xl animate-view-enter"
                    role="listbox"
                    aria-label="Switch demo member"
                  >
                    <div className="px-2.5 py-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        Switch Demo Member
                      </p>
                    </div>
                    <div className="mt-1 space-y-1">
                      {state.members.map((member) => {
                        const isSelected = member.id === activeMember.id;
                        const mBalance = getMemberBalance(state, member.id);
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => {
                              switchMember(member.id);
                              setSwitcherOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-[#C85558]/[0.08]"
                            style={
                              isSelected
                                ? {
                                    backgroundColor: 'var(--accent-lime-dim)',
                                    border: '1px solid rgba(200, 85, 88, 0.32)',
                                  }
                                : { border: '1px solid transparent' }
                            }
                            role="option"
                            aria-selected={isSelected}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AvatarBadge member={member} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-semibold">{member.name}</span>
                                  {isSelected && <Check className="h-3 w-3 text-[#C85558]" />}
                                </div>
                                <p className="truncate text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                                  {member.role}
                                </p>
                              </div>
                            </div>
                            <span
                              className="font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                              style={{
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--accent-lime)',
                              }}
                            >
                              {mBalance}c
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Compact Module Navigation Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-t px-4 py-2 lg:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-lime-dim)',
                          color: 'var(--accent-lime)',
                          border: '1px solid rgba(200, 85, 88, 0.32)',
                        }
                      : {
                          backgroundColor: 'var(--bg-secondary)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-subtle)',
                        }
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Page Body (extra bottom padding ensures fixed roll badge never covers controls) */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-20 sm:px-6">
          <div key={activeSection} className="animate-view-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Reset Confirmation Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setResetModalOpen(false)}
          />
          <div className="ss-card relative z-10 w-full max-w-md rounded-2xl p-6 shadow-2xl animate-view-enter">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">Reset Demo Data?</h3>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  This will restore all 5 demo members, initial 10-credit starting balances, original 14 skill offers,
                  sample bookings, slots, ratings, and transaction ledgers. Any custom offers or bookings will be cleared.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="ss-surface rounded-xl px-4 py-2 text-xs font-semibold hover:opacity-90"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  performResetDemo();
                  setResetModalOpen(false);
                }}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts & Mandatory Roll Number Badge */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <RollNumberBadge />
    </div>
  );
};
