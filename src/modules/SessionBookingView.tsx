import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Clock,
  Code2,
  Coins,
  Filter,
  Globe,
  Lock,
  Megaphone,
  Mic,
  Music,
  Palette,
  PenTool,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Table2,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import {
  getMemberById,
  getOfferOpenSlots,
  getOfferRatingStats,
  isSlotOccupied,
  validateBooking,
} from '../domain/engine';
import { Booking, CATEGORIES, Category, LEVELS, SkillOffer } from '../domain/types';
import {
  formatDateShort,
  formatTimeRange,
  formatTimeShort,
} from '../utils/format';
import { AvatarBadge, EmptyState } from '../components/UIPrimitives';

function toDayKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getSkillIcon(offer: SkillOffer) {
  const lower = offer.title.toLowerCase();
  if (lower.includes('python') || lower.includes('java')) return Code2;
  if (lower.includes('web')) return Globe;
  if (lower.includes('video')) return Video;
  if (lower.includes('photo')) return Camera;
  if (lower.includes('graphic')) return PenTool;
  if (lower.includes('excel') || lower.includes('data')) return Table2;
  if (lower.includes('speaking')) return Mic;

  const map: Record<Category, typeof Sparkles> = {
    Programming: Code2,
    Design: Palette,
    Business: Briefcase,
    Marketing: Megaphone,
    Communication: Mic,
    Academics: BookOpen,
    Music: Music,
    Productivity: Table2,
  };
  return map[offer.category] ?? Sparkles;
}

export const SessionBookingView: React.FC = () => {
  const {
    state,
    activeMember,
    balance,
    stats,
    selectedBookingOfferId,
    setSelectedBookingOfferId,
    setActiveSection,
    performBookSession,
  } = useSkillSwap();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<string>('All');

  const defaultOfferId = useMemo(() => {
    if (selectedBookingOfferId && state.offers.some((o) => o.id === selectedBookingOfferId)) {
      return selectedBookingOfferId;
    }
    const firstAvailable = state.offers.find(
      (o) => o.mentorId !== activeMember.id && getOfferOpenSlots(state, o).length > 0
    );
    return firstAvailable?.id ?? state.offers[0]?.id ?? '';
  }, [selectedBookingOfferId, state, activeMember.id]);

  const [offerId, setOfferId] = useState<string>(defaultOfferId);
  const [selectedDayKey, setSelectedDayKey] = useState<string>('ALL');
  const [slotId, setSlotId] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (selectedBookingOfferId) {
      setOfferId(selectedBookingOfferId);
      setConfirmedBooking(null);
      setValidationError(null);
    }
  }, [selectedBookingOfferId]);

  // 1. Available Skills list with search, category & level filters
  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.offers
      .map((offer) => {
        const mentor = getMemberById(state, offer.mentorId);
        const openSlots = getOfferOpenSlots(state, offer);
        const ratingStats = getOfferRatingStats(state, offer);
        return {
          offer,
          mentor,
          openSlots,
          ratingStats,
          isFullyBooked: openSlots.length === 0,
          isOwnOffer: offer.mentorId === activeMember.id,
        };
      })
      .filter(({ offer, mentor }) => {
        if (categoryFilter !== 'All' && offer.category !== categoryFilter) return false;
        if (levelFilter !== 'All' && offer.level !== levelFilter) return false;
        if (q) {
          const titleHit = offer.title.toLowerCase().includes(q);
          const mentorHit = (mentor?.name ?? '').toLowerCase().includes(q);
          if (!titleHit && !mentorHit) return false;
        }
        return true;
      });
  }, [state, activeMember.id, searchQuery, categoryFilter, levelFilter]);

  const selectedOffer = useMemo(
    () => state.offers.find((o) => o.id === offerId) ?? state.offers[0],
    [state.offers, offerId]
  );

  // Build next 7 days strip from actual current date
  const nextSevenDays = useMemo(() => {
    const days: { key: string; weekday: string; dayNum: string }[] = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
      days.push({
        key: toDayKey(d),
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: String(d.getDate()),
      });
    }
    return days;
  }, []);

  // All slots for selected offer within next 7 days (including past/taken if present for validation feedback)
  const offerSlots = useMemo(() => {
    if (!selectedOffer) return [];
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return selectedOffer.slots
      .filter((s) => new Date(s.startTime).getTime() <= now + sevenDaysMs)
      .slice()
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [selectedOffer]);

  // Days that have open slots for this offer
  const daySlotCounts = useMemo(() => {
    const counts = new Map<string, { open: number; total: number }>();
    const now = Date.now();
    for (const s of offerSlots) {
      const key = toDayKey(s.startTime);
      const cur = counts.get(key) ?? { open: 0, total: 0 };
      cur.total += 1;
      if (new Date(s.startTime).getTime() > now && !isSlotOccupied(state, s.id)) {
        cur.open += 1;
      }
      counts.set(key, cur);
    }
    return counts;
  }, [offerSlots, state]);

  // Auto-select first open day & slot when changing selected offer
  useEffect(() => {
    if (!selectedOffer) return;
    const open = getOfferOpenSlots(state, selectedOffer);
    if (open.length > 0) {
      const firstKey = toDayKey(open[0].startTime);
      const inSevenDays = nextSevenDays.some((d) => d.key === firstKey);
      setSelectedDayKey(inSevenDays ? firstKey : 'ALL');
      setSlotId(open[0].id);
    } else if (offerSlots.length > 0) {
      setSelectedDayKey('ALL');
      setSlotId(offerSlots[0].id);
    } else {
      setSelectedDayKey('ALL');
      setSlotId('');
    }
    setValidationError(null);
  }, [selectedOffer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibleSlots = useMemo(() => {
    if (selectedDayKey === 'ALL') return offerSlots;
    return offerSlots.filter((s) => toDayKey(s.startTime) === selectedDayKey);
  }, [offerSlots, selectedDayKey]);

  const selectedSlot = offerSlots.find((s) => s.id === slotId) ?? null;
  const mentor = selectedOffer ? getMemberById(state, selectedOffer.mentorId) : undefined;
  const ratingStats = selectedOffer
    ? getOfferRatingStats(state, selectedOffer)
    : { averageRating: 0, ratingCount: 0 };
  const openSlotsCount = selectedOffer ? getOfferOpenSlots(state, selectedOffer).length : 0;

  const liveValidation = useMemo(() => {
    if (!selectedOffer || !selectedSlot) {
      return { valid: false as const, error: 'Please select a skill and time slot.' };
    }
    return validateBooking(state, {
      learnerId: activeMember.id,
      offerId: selectedOffer.id,
      slotId: selectedSlot.id,
    });
  }, [state, activeMember.id, selectedOffer, selectedSlot]);

  const handleSelectOffer = (id: string) => {
    setOfferId(id);
    setSelectedBookingOfferId(id);
    setConfirmedBooking(null);
    setValidationError(null);
  };

  const handleSelectDay = (dayKey: string) => {
    setSelectedDayKey(dayKey);
    setValidationError(null);
    const matching =
      dayKey === 'ALL'
        ? offerSlots
        : offerSlots.filter((s) => toDayKey(s.startTime) === dayKey);
    const firstOpen = matching.find(
      (s) => new Date(s.startTime).getTime() > Date.now() && !isSlotOccupied(state, s.id)
    );
    if (firstOpen) {
      setSlotId(firstOpen.id);
    } else if (matching.length > 0) {
      setSlotId(matching[0].id);
    }
  };

  const handleConfirmBooking = () => {
    if (!selectedOffer || !selectedSlot) {
      setValidationError('Please select a skill and time slot first.');
      return;
    }
    const result = performBookSession(selectedOffer.id, selectedSlot.id);
    if (result.ok) {
      const data = result.data as { booking: Booking };
      setConfirmedBooking(data.booking);
      setValidationError(null);
    } else {
      setValidationError(result.error);
    }
  };

  if (confirmedBooking) {
    const bookedMentor = getMemberById(state, confirmedBooking.mentorId);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div
          className="ss-card rounded-2xl p-6 text-center sm:p-8"
          style={{ borderColor: 'var(--border-strong)' }}
          data-testid="booking-confirmation"
        >
          <div
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}
          >
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <span
            className="font-mono-num inline-block rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}
          >
            Booking ID: {confirmedBooking.id}
          </span>
          <h2 className="font-display mt-3 text-2xl font-extrabold">Booking Confirmed!</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {confirmedBooking.creditCost} credit{confirmedBooking.creditCost === 1 ? '' : 's'} deducted immediately from{' '}
            {activeMember.name}&apos;s wallet. Your slot is reserved.
          </p>

          <div className="ss-surface mt-6 grid grid-cols-1 gap-3 rounded-2xl p-4 text-left text-xs sm:grid-cols-2">
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Selected Skill</span>
              <p className="mt-0.5 font-semibold">{confirmedBooking.skillTitle}</p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Mentor</span>
              <p className="mt-0.5 font-semibold">{bookedMentor?.name}</p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Date &amp; Time</span>
              <p className="mt-0.5 font-semibold">
                {formatDateShort(confirmedBooking.startTime)} ·{' '}
                {formatTimeRange(confirmedBooking.startTime, confirmedBooking.endTime)}
              </p>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Remaining Wallet Balance</span>
              <p className="font-mono-num mt-0.5 font-bold" style={{ color: 'var(--accent-lime)' }}>
                {balance} credits
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setActiveSection('sessions');
              }}
              className="ss-btn-lime rounded-xl px-5 py-2.5 text-sm"
            >
              View in My Sessions
            </button>
            <button
              type="button"
              onClick={() => setConfirmedBooking(null)}
              className="ss-surface rounded-xl px-5 py-2.5 text-sm font-semibold hover:opacity-90"
            >
              Book Another Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  const remainingAfter = selectedOffer ? balance - selectedOffer.creditCost : balance;
  const SelectedIcon = selectedOffer ? getSkillIcon(selectedOffer) : Sparkles;

  return (
    <div className="space-y-6">
      {/* Top Hero Banner matching reference layout, styled in website's soft light-red palette */}
      <section
        className="ss-card relative overflow-hidden rounded-2xl p-5 sm:p-6"
        style={{
          background:
            'radial-gradient(circle at 88% 35%, rgba(200, 85, 88, 0.16), transparent 45%), radial-gradient(circle at 12% 80%, rgba(51, 92, 103, 0.08), transparent 48%), var(--bg-card)',
        }}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm"
              style={{
                backgroundColor: 'var(--accent-lime-dim)',
                color: 'var(--accent-lime)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <CalendarPlus className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Session <span style={{ color: 'var(--accent-lime)' }}>Booking</span>
              </h2>
              <p className="mt-0.5 text-sm font-semibold">Your next skill starts here.</p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Choose what you want to learn, pick an available date &amp; time, and reserve your 1-on-1 slot.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start md:self-center">
            <div className="ss-surface rounded-xl px-3.5 py-2 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Active Bookings: </span>
              <strong className="font-mono-num" style={{ color: 'var(--accent-lime)' }}>
                {stats.activeBookingsCount}/3
              </strong>
            </div>
            <div className="ss-surface rounded-xl px-3.5 py-2 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Balance: </span>
              <strong className="font-mono-num" style={{ color: 'var(--accent-lime)' }}>
                {balance} credits
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Portal: Available Skills (Left) + Book Your Session (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: 1. Available Skills */}
        <div className="space-y-4 lg:col-span-7">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-display text-lg font-bold">Available Skills</h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[170px] flex-1 sm:flex-initial">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skills..."
                  className="ss-input w-full rounded-xl py-1.5 pr-2.5 pl-8 text-xs"
                  aria-label="Search available skills"
                />
              </div>

              <div className="relative">
                <Filter
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="ss-input rounded-xl py-1.5 pr-2.5 pl-7 text-xs"
                  aria-label="Filter booking skills by category"
                >
                  <option value="All">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="ss-input rounded-xl px-2.5 py-1.5 text-xs"
                aria-label="Filter booking skills by level"
              >
                <option value="All">All Levels</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Skills Card Grid */}
          {filteredSkills.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No matching skills found"
              description="Clear search or filters to see all available peer sessions."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('All');
                    setLevelFilter('All');
                  }}
                  className="ss-btn-lime rounded-xl px-3.5 py-2 text-xs"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {filteredSkills.map(
                ({ offer, mentor: m, openSlots, ratingStats: rStats, isFullyBooked, isOwnOffer }) => {
                  const Icon = getSkillIcon(offer);
                  const isSelected = selectedOffer?.id === offer.id;
                  const isPopular = rStats.averageRating >= 4.8 && !isFullyBooked;

                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => handleSelectOffer(offer.id)}
                      className="ss-card-interactive relative flex flex-col justify-between rounded-2xl p-4 text-left"
                      style={
                        isSelected
                          ? {
                              borderColor: 'var(--accent-lime)',
                              boxShadow: '0 0 0 2px var(--accent-lime-dim), var(--shadow-card)',
                            }
                          : undefined
                      }
                      data-testid={`booking-skill-card-${offer.id}`}
                    >
                      {isPopular && (
                        <span
                          className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs"
                          style={{
                            backgroundColor: 'var(--accent-violet)',
                            color: '#FFFFFF',
                          }}
                        >
                          <Star className="h-2.5 w-2.5 fill-current" /> Popular
                        </span>
                      )}

                      <div className="flex items-start gap-3">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: isSelected ? 'var(--accent-lime-dim)' : 'var(--bg-secondary)',
                            color: isSelected ? 'var(--accent-lime)' : 'var(--accent-violet)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4 className="font-display truncate text-sm font-bold">{offer.title}</h4>
                          <div className="mt-1 flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {m && <AvatarBadge member={m} size="sm" />}
                            <span className="truncate">
                              {m?.name}
                              {isOwnOffer && ' (You)'}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[11px]">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            <span className="font-mono-num font-semibold">
                              {rStats.averageRating > 0 ? rStats.averageRating.toFixed(1) : 'New'}
                            </span>
                            {rStats.ratingCount > 0 && (
                              <span style={{ color: 'var(--text-muted)' }}>({rStats.ratingCount})</span>
                            )}
                            <span className="ml-1 rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-muted)' }}>
                              {offer.level}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="mt-3.5 flex items-center justify-between border-t pt-2.5 text-[11px]"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                          <Clock className="h-3 w-3" />
                          {offer.duration} min
                        </span>

                        <span className="font-mono-num inline-flex items-center gap-1 font-bold" style={{ color: 'var(--accent-lime)' }}>
                          <Coins className="h-3 w-3" />
                          {offer.creditCost} Credit{offer.creditCost === 1 ? '' : 's'}
                        </span>

                        {isFullyBooked ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-600/12 px-2 py-0.5 font-semibold text-rose-700">
                            <Lock className="h-2.5 w-2.5" />
                            Fully Booked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                            <Users className="h-3 w-3" />
                            {openSlots.length} slot{openSlots.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          )}

          {/* Bottom Community Highlight Card */}
          <div
            className="ss-card flex items-center justify-between gap-4 rounded-2xl p-4"
            style={{
              background:
                'linear-gradient(120deg, rgba(200, 85, 88, 0.08) 0%, rgba(51, 92, 103, 0.08) 100%), var(--bg-card)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}
              >
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold">Exchange Skills. Grow Together.</p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Every credit is held safely until the mentor marks your session Completed.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: 2. Select Session + 3. Booking Summary + 4. Confirm Booking */}
        <div className="lg:col-span-5">
          <section className="ss-card sticky top-24 space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" style={{ color: 'var(--accent-lime)' }} />
                <h3 className="font-display text-base font-bold">Book Your Session</h3>
              </div>
              <span
                className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--accent-violet-dim)', color: 'var(--accent-violet)' }}
              >
                {openSlotsCount === 0 ? 'Fully Booked' : `${openSlotsCount} open`}
              </span>
            </div>

            {selectedOffer && (
              <>
                {/* Selected Skill Card */}
                <div className="ss-surface flex items-center gap-3 rounded-xl p-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}
                  >
                    <SelectedIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{selectedOffer.title}</p>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      by {mentor?.name} · ★{' '}
                      {ratingStats.averageRating > 0 ? ratingStats.averageRating.toFixed(1) : 'New'} ·{' '}
                      {selectedOffer.duration} min ·{' '}
                      <strong style={{ color: 'var(--accent-lime)' }}>
                        {selectedOffer.creditCost} Credit{selectedOffer.creditCost === 1 ? '' : 's'}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Select Date (Next 7 Days) */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold">Select Date (Next 7 Days)</span>
                    <button
                      type="button"
                      onClick={() => handleSelectDay('ALL')}
                      className="text-[11px] font-semibold hover:underline"
                      style={{
                        color: selectedDayKey === 'ALL' ? 'var(--accent-lime)' : 'var(--text-muted)',
                      }}
                    >
                      Show all 7 days
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {nextSevenDays.map((day) => {
                      const counts = daySlotCounts.get(day.key);
                      const hasOpen = (counts?.open ?? 0) > 0;
                      const isDaySelected = selectedDayKey === day.key;

                      return (
                        <button
                          key={day.key}
                          type="button"
                          onClick={() => handleSelectDay(day.key)}
                          className="flex flex-col items-center rounded-xl border py-2 text-center transition"
                          style={
                            isDaySelected
                              ? {
                                  backgroundColor: 'var(--accent-lime)',
                                  borderColor: 'var(--accent-lime)',
                                  color: 'var(--accent-lime-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-secondary)',
                                  borderColor: 'var(--border-subtle)',
                                  opacity: counts?.total ? 1 : 0.55,
                                }
                          }
                        >
                          <span className="text-[10px] font-medium">{day.weekday}</span>
                          <span className="font-mono-num text-xs font-bold">{day.dayNum}</span>
                          <span
                            className="mt-1 h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor: isDaySelected
                                ? 'var(--accent-lime-text)'
                                : hasOpen
                                  ? 'var(--accent-lime)'
                                  : 'transparent',
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Select Time Slot */}
                <div>
                  <span className="mb-2 block text-xs font-semibold">Select Time Slot</span>
                  {visibleSlots.length === 0 ? (
                    <div className="ss-surface rounded-xl p-3 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      No time slots on this day. Pick another highlighted day or click &ldquo;Show all 7 days&rdquo;.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {visibleSlots.map((slot) => {
                        const occupied = isSlotOccupied(state, slot.id);
                        const isPast = new Date(slot.startTime).getTime() <= Date.now();
                        const isSelected = slot.id === slotId;

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => {
                              setSlotId(slot.id);
                              setValidationError(null);
                            }}
                            className="flex flex-col rounded-xl border px-3 py-2 text-left transition"
                            style={
                              isSelected
                                ? {
                                    backgroundColor: 'var(--accent-lime)',
                                    borderColor: 'var(--accent-lime)',
                                    color: 'var(--accent-lime-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-secondary)',
                                    borderColor: 'var(--border-subtle)',
                                  }
                            }
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono-num text-xs font-bold">
                                {formatTimeShort(slot.startTime)}
                              </span>
                              {occupied ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold opacity-80">
                                  <Lock className="h-2.5 w-2.5" /> Taken
                                </span>
                              ) : isPast ? (
                                <span className="text-[10px] font-semibold opacity-75">Past</span>
                              ) : null}
                            </div>
                            <span className="text-[10px] opacity-80">
                              {formatDateShort(slot.startTime)} · {selectedOffer.duration}m
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Booking Summary */}
                <div className="ss-surface space-y-2 rounded-xl p-3.5 text-xs">
                  <p className="font-display text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    Booking Summary
                  </p>
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Selected Skill</span>
                    <span className="font-semibold text-right">{selectedOffer.title}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Mentor</span>
                    <span className="font-semibold">{mentor?.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Date &amp; Time</span>
                    <span className="font-mono-num font-semibold text-right">
                      {selectedSlot
                        ? `${formatDateShort(selectedSlot.startTime)} · ${formatTimeShort(selectedSlot.startTime)}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Duration</span>
                    <span className="font-mono-num font-semibold">{selectedOffer.duration} min</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>Credit Cost</span>
                    <span className="font-mono-num font-semibold">
                      {selectedOffer.creditCost} Credit{selectedOffer.creditCost === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex justify-between border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="font-semibold">Remaining Balance</span>
                    <span
                      className="font-mono-num text-sm font-extrabold"
                      style={{ color: remainingAfter >= 0 ? 'var(--accent-lime)' : '#B91C1C' }}
                    >
                      {remainingAfter} Credit{remainingAfter === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {/* Validation Notice / Error Banner */}
                {(validationError || !liveValidation.valid) && (
                  <div
                    className="flex items-start gap-2.5 rounded-xl border border-rose-600/35 bg-rose-500/10 p-3 text-xs text-rose-800"
                    role="alert"
                    data-testid="booking-error-banner"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <div>
                      <p className="font-semibold">
                        {validationError ? 'Booking Rejected' : 'Validation Notice'}
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        {validationError ?? (!liveValidation.valid ? liveValidation.error : '')}
                      </p>
                    </div>
                  </div>
                )}

                {liveValidation.valid && !validationError && (
                  <div
                    className="flex items-start gap-2 rounded-xl border p-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--accent-lime-dim)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-lime)' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Ready to book. Full refund if cancelled ≥ 2 hours before start.
                    </span>
                  </div>
                )}

                {/* 4. Confirm Booking */}
                <button
                  type="button"
                  disabled={openSlotsCount === 0 && !selectedSlot}
                  onClick={handleConfirmBooking}
                  className="ss-btn-lime flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
                  data-testid="confirm-booking-button"
                >
                  <span>
                    {openSlotsCount === 0 && !selectedSlot
                      ? 'Fully Booked'
                      : 'Confirm Booking'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
