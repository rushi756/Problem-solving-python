import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import {
  getMemberById,
  getOfferOpenSlots,
  getOfferRatingStats,
} from '../domain/engine';
import { CATEGORIES, DURATIONS, LEVELS } from '../domain/types';
import {
  formatDateShort,
  formatDateTimeFull,
  formatRelativeTimeFromNow,
  formatTimeRange,
} from '../utils/format';
import {
  AvatarBadge,
  CategoryPill,
  EmptyState,
  LevelPill,
  StarRatingDisplay,
  StatusBadge,
} from '../components/UIPrimitives';

function toLocalDateTimeInput(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const MentorDeskView: React.FC = () => {
  const {
    state,
    activeMember,
    performCompleteSession,
    performCreateOffer,
  } = useSkillSwap();

  // Part A: Create Skill Offer state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Programming');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState<string>('Beginner');
  const [duration, setDuration] = useState<number>(60);
  const [creditCost, setCreditCost] = useState<number>(3);
  const [slotInput, setSlotInput] = useState<string>(() => toLocalDateTimeInput(24));
  const [slotStartTimes, setSlotStartTimes] = useState<string[]>(() => [
    new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const myOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === activeMember.id),
    [state.offers, activeMember.id]
  );

  // Part B: Bookings made on mentor's offers, sorted by startTime ascending
  const mentorBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.mentorId === activeMember.id)
        .slice()
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()),
    [state.bookings, activeMember.id]
  );

  const handleAddSlot = () => {
    setFormError(null);
    if (!slotInput) {
      setFormError('Pick a date and time before adding a slot.');
      return;
    }
    const parsed = new Date(slotInput);
    if (Number.isNaN(parsed.getTime())) {
      setFormError('Invalid date/time format.');
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      setFormError('Past time slots cannot be added. Choose a future date and time.');
      return;
    }
    const iso = parsed.toISOString();
    if (slotStartTimes.includes(iso)) {
      setFormError('This exact time slot is already added.');
      return;
    }
    setSlotStartTimes((prev) => [...prev, iso].sort());
  };

  const handleRemoveSlot = (iso: string) => {
    setSlotStartTimes((prev) => prev.filter((s) => s !== iso));
  };

  const handleCreateOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = performCreateOffer({
      title,
      category,
      description,
      level,
      duration,
      creditCost,
      slotStartTimes,
    });
    if (result.ok) {
      setTitle('');
      setDescription('');
      setSlotStartTimes([]);
    } else {
      setFormError(result.error);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold">Mentor Desk</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Create new peer skill offers and complete taught sessions for{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{activeMember.name}</strong>.
          </p>
        </div>
        <div className="ss-surface inline-flex items-center gap-2 self-start rounded-xl px-3 py-2 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#C85558]" />
          <span>Credits reach your wallet only after you mark a session Completed.</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* PART A: Create Skill Offer */}
        <section className="ss-card rounded-2xl p-5 xl:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#C85558]" />
            <h3 className="font-display text-lg font-bold">Create Skill Offer</h3>
          </div>

          <form onSubmit={handleCreateOfferSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="offer-title" className="block text-xs font-semibold">
                Skill Title *
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., TypeScript Generics Workshop"
                className="ss-input mt-1.5 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="offer-category" className="block text-xs font-semibold">
                  Category *
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="ss-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="offer-level" className="block text-xs font-semibold">
                  Level *
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="ss-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="offer-description" className="block text-xs font-semibold">
                Description *
              </label>
              <textarea
                id="offer-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will learners build or practice during this session?"
                className="ss-input mt-1.5 w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="offer-duration" className="block text-xs font-semibold">
                  Duration *
                </label>
                <select
                  id="offer-duration"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="ss-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm"
                >
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="offer-cost" className="block text-xs font-semibold">
                  Credit Cost (1–5) *
                </label>
                <input
                  id="offer-cost"
                  type="number"
                  min={1}
                  max={5}
                  value={creditCost}
                  onChange={(e) => setCreditCost(Number(e.target.value))}
                  className="ss-input font-mono-num mt-1.5 w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Available Time Slots Builder */}
            <div className="ss-surface rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <label htmlFor="offer-slot-input" className="text-xs font-semibold">
                  Available Time Slots * ({slotStartTimes.length})
                </label>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Future slots only
                </span>
              </div>

              <div className="mt-2 flex gap-2">
                <input
                  id="offer-slot-input"
                  type="datetime-local"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                  className="ss-input min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-violet-dim)',
                    color: 'var(--accent-violet)',
                    border: '1px solid rgba(51, 92, 103, 0.28)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {slotStartTimes.length === 0 ? (
                <p className="mt-2.5 text-[11px] text-amber-700">
                  No time slots added yet. Add at least one future slot before publishing.
                </p>
              ) : (
                <div className="mt-2.5 space-y-1.5">
                  {slotStartTimes.map((iso) => (
                    <div
                      key={iso}
                      className="flex items-center justify-between rounded-lg bg-[#9E2A2B]/[0.07] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-mono-num">{formatDateTimeFull(iso)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(iso)}
                        className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                        aria-label={`Remove slot ${iso}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {formError && (
              <div
                className="flex items-start gap-2 rounded-xl border border-rose-600/35 bg-rose-500/10 p-3 text-xs text-rose-800"
                role="alert"
                data-testid="create-offer-error"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              className="ss-btn-lime w-full rounded-xl px-4 py-2.5 text-sm"
              data-testid="publish-offer-button"
            >
              Publish Offer to Marketplace
            </button>
          </form>
        </section>

        {/* PART B & C: Bookings on Mentor's Offers + Complete Session */}
        <div className="space-y-6 xl:col-span-7">
          <section className="ss-card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">Incoming Session Bookings</h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Sorted chronologically by start time. Mark Booked sessions Completed after they begin.
                </p>
              </div>
              <span className="font-mono-num rounded-full bg-[#9E2A2B]/10 px-2.5 py-0.5 text-xs font-semibold">
                {mentorBookings.length}
              </span>
            </div>

            {mentorBookings.length === 0 ? (
              <EmptyState
                icon={<Calendar className="h-5 w-5" />}
                title="No bookings on your offers yet"
                description="When learners book slots from your published skill offers, they will appear here."
              />
            ) : (
              <div className="space-y-3">
                {mentorBookings.map((booking) => {
                  const learner = getMemberById(state, booking.learnerId);
                  const hasStarted = Date.now() >= new Date(booking.startTime).getTime();

                  return (
                    <article
                      key={booking.id}
                      className="ss-surface flex flex-col justify-between gap-4 rounded-xl p-4 sm:flex-row sm:items-center"
                      data-testid={`mentor-booking-${booking.id}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono-num rounded px-1.5 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: 'var(--accent-violet-dim)', color: 'var(--accent-violet)' }}
                          >
                            {booking.id}
                          </span>
                          <StatusBadge status={booking.status} />
                          <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent-lime)' }}>
                            +{booking.creditCost}c on completion
                          </span>
                        </div>

                        <h4 className="text-sm font-bold">{booking.skillTitle}</h4>

                        <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {learner && (
                            <span className="inline-flex items-center gap-1.5">
                              <AvatarBadge member={learner} size="sm" />
                              <span>
                                Learner: <strong style={{ color: 'var(--text-primary)' }}>{learner.name}</strong>
                              </span>
                            </span>
                          )}
                          <span>
                            {formatDateShort(booking.startTime)} · {formatTimeRange(booking.startTime, booking.endTime)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-start gap-1.5 sm:items-end shrink-0">
                        {booking.status === 'Booked' && (
                          <>
                            <button
                              type="button"
                              onClick={() => performCompleteSession(booking.id)}
                              className={
                                hasStarted
                                  ? 'ss-btn-lime inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs'
                                  : 'ss-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold opacity-80 hover:opacity-100'
                              }
                              data-testid={`complete-session-${booking.id}`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Completed
                            </button>
                            <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: hasStarted ? 'var(--accent-lime)' : 'var(--text-muted)' }}>
                              <Clock className="h-3 w-3" />
                              {hasStarted
                                ? `Started (${formatRelativeTimeFromNow(booking.startTime)}) · Eligible`
                                : `Starts ${formatRelativeTimeFromNow(booking.startTime)}`}
                            </span>
                          </>
                        )}

                        {booking.status === 'Completed' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-lime)' }}>
                            <CheckCircle2 className="h-4 w-4" />
                            +{booking.creditCost}c Credited
                          </span>
                        )}

                        {booking.status === 'Cancelled' && (
                          <span className="text-xs font-medium text-rose-700">
                            Cancelled (cannot complete)
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mentor's Published Offers Summary */}
          <section className="ss-card rounded-2xl p-5">
            <h3 className="font-display mb-3 text-base font-bold">
              Your Published Offers ({myOffers.length})
            </h3>
            {myOffers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                You haven&apos;t published any offers yet. Use the form on the left to list one.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {myOffers.map((offer) => {
                  const openSlots = getOfferOpenSlots(state, offer);
                  const rStats = getOfferRatingStats(state, offer);
                  return (
                    <div key={offer.id} className="ss-surface rounded-xl p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <CategoryPill category={offer.category} />
                        <LevelPill level={offer.level} />
                      </div>
                      <h4 className="mt-2 text-sm font-bold">{offer.title}</h4>
                      <div className="mt-2 flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <span className="font-mono-num">
                          {offer.creditCost}c · {offer.duration}m · {openSlots.length} open
                        </span>
                        <StarRatingDisplay rating={rStats.averageRating} count={rStats.ratingCount} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
