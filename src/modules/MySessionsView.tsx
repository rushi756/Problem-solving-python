import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Star,
  XCircle,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import { calculateRefund, getMemberById } from '../domain/engine';
import { Booking, BookingStatus } from '../domain/types';
import {
  formatDateShort,
  formatRelativeTimeFromNow,
  formatTimeRange,
} from '../utils/format';
import {
  AvatarBadge,
  EmptyState,
  StatusBadge,
} from '../components/UIPrimitives';

type SessionTab = 'Upcoming' | 'Completed' | 'Cancelled';

const TAB_TO_STATUS: Record<SessionTab, BookingStatus> = {
  Upcoming: 'Booked',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
};

export const MySessionsView: React.FC = () => {
  const {
    state,
    activeMember,
    setActiveSection,
    performCancelSession,
    performSubmitRating,
  } = useSkillSwap();

  const [activeTab, setActiveTab] = useState<SessionTab>('Upcoming');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [hoverRating, setHoverRating] = useState<Record<string, number>>({});
  const [draftRating, setDraftRating] = useState<Record<string, number>>({});

  const myBookings = useMemo(
    () => state.bookings.filter((b) => b.learnerId === activeMember.id),
    [state.bookings, activeMember.id]
  );

  const counts = useMemo(
    () => ({
      Upcoming: myBookings.filter((b) => b.status === 'Booked').length,
      Completed: myBookings.filter((b) => b.status === 'Completed').length,
      Cancelled: myBookings.filter((b) => b.status === 'Cancelled').length,
    }),
    [myBookings]
  );

  const visibleSessions = useMemo(() => {
    const targetStatus = TAB_TO_STATUS[activeTab];
    return myBookings
      .filter((b) => b.status === targetStatus)
      .slice()
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [myBookings, activeTab]);

  const cancelPreview = useMemo(() => {
    if (!cancelTarget) return null;
    return calculateRefund(cancelTarget);
  }, [cancelTarget]);

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    performCancelSession(cancelTarget.id);
    setCancelTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold">My Sessions</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Manage {activeMember.name}&apos;s booked, completed, and cancelled learning sessions.
          </p>
        </div>

        <div className="ss-surface flex items-center gap-2 self-start rounded-xl px-3 py-2 text-xs">
          <Clock className="h-3.5 w-3.5 text-[#335C67]" />
          <span>
            2-Hour Cancellation Rule: <strong>≥2h = 100%</strong> · <strong>&lt;2h = 50% floored</strong>
          </span>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['Upcoming', 'Completed', 'Cancelled'] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-lime-dim)',
                      color: 'var(--accent-lime)',
                      border: '1px solid rgba(200, 85, 88, 0.35)',
                    }
                  : {
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }
              }
            >
              <span>{tab}</span>
              <span className="font-mono-num rounded-full bg-[#9E2A2B]/10 px-1.5 py-0.5 text-[10px]">
                {counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Session List */}
      {visibleSessions.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="h-5 w-5" />}
          title={`No ${activeTab.toLowerCase()} sessions`}
          description={
            activeTab === 'Upcoming'
              ? 'You have no upcoming learning sessions booked. Browse Skill Marketplace to schedule one.'
              : activeTab === 'Completed'
                ? 'Once a mentor marks your session Completed, it will appear here for rating.'
                : 'Any cancelled bookings and their refunded credits appear here.'
          }
          action={
            activeTab === 'Upcoming' ? (
              <button
                type="button"
                onClick={() => setActiveSection('marketplace')}
                className="ss-btn-lime rounded-xl px-4 py-2 text-xs"
              >
                Explore Skill Marketplace
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleSessions.map((booking) => {
            const mentor = getMemberById(state, booking.mentorId);
            const refundCalc = booking.status === 'Booked' ? calculateRefund(booking) : null;
            const currentDraft = draftRating[booking.id] ?? 5;
            const currentHover = hoverRating[booking.id] ?? 0;

            return (
              <article
                key={booking.id}
                className="ss-card rounded-2xl p-5"
                data-testid={`session-card-${booking.id}`}
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  {/* Left Details */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--accent-violet-dim)', color: 'var(--accent-violet)' }}
                      >
                        {booking.id}
                      </span>
                      <StatusBadge status={booking.status} />
                      <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--accent-lime)' }}>
                        {booking.creditCost} credit{booking.creditCost === 1 ? '' : 's'}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold">{booking.skillTitle}</h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {mentor && (
                        <span className="inline-flex items-center gap-1.5">
                          <AvatarBadge member={mentor} size="sm" />
                          <span>
                            Mentor: <strong style={{ color: 'var(--text-primary)' }}>{mentor.name}</strong>
                          </span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#335C67]" />
                        {formatDateShort(booking.startTime)}
                      </span>
                      <span className="font-mono-num inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#335C67]" />
                        {formatTimeRange(booking.startTime, booking.endTime)} ({booking.duration}m)
                      </span>
                      {booking.status === 'Booked' && (
                        <span className="text-[11px] font-medium" style={{ color: 'var(--accent-violet)' }}>
                          ({formatRelativeTimeFromNow(booking.startTime)})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-col items-start gap-2 lg:items-end">
                    {booking.status === 'Booked' && refundCalc && (
                      <>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(booking)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C85558]/40 bg-[#C85558]/10 px-3.5 py-2 text-xs font-semibold text-[#8F2B2E] transition hover:bg-[#C85558]/20"
                          data-testid={`cancel-session-${booking.id}`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel Session
                        </button>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Refund if cancelled now:{' '}
                          <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                            {refundCalc.refundAmount}c ({refundCalc.ratePercent}%)
                          </strong>
                        </p>
                      </>
                    )}

                    {booking.status === 'Cancelled' && (
                      <div className="ss-surface rounded-xl px-3.5 py-2 text-xs">
                        <span style={{ color: 'var(--text-secondary)' }}>Refund credited: </span>
                        <strong className="font-mono-num text-[#335C67]">
                          +{booking.refundAmount ?? 0} credit{(booking.refundAmount ?? 0) === 1 ? '' : 's'}
                        </strong>
                      </div>
                    )}

                    {booking.status === 'Completed' && (
                      <div className="w-full lg:w-auto">
                        {booking.rating !== null ? (
                          <div className="ss-surface inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#C85558]" />
                            <span>Your Rating:</span>
                            <span className="inline-flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`h-3.5 w-3.5 ${
                                    star <= (booking.rating ?? 0)
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-600'
                                  }`}
                                />
                              ))}
                            </span>
                            <span className="font-mono-num font-bold">{booking.rating}/5</span>
                          </div>
                        ) : (
                          <div className="ss-surface flex flex-wrap items-center gap-3 rounded-xl p-3">
                            <span className="text-xs font-medium">Rate this session:</span>
                            <div className="flex items-center gap-1" role="group" aria-label="Select star rating">
                              {[1, 2, 3, 4, 5].map((star) => {
                                const filled = star <= (currentHover || currentDraft);
                                return (
                                  <button
                                    key={star}
                                    type="button"
                                    onMouseEnter={() =>
                                      setHoverRating((prev) => ({ ...prev, [booking.id]: star }))
                                    }
                                    onMouseLeave={() =>
                                      setHoverRating((prev) => ({ ...prev, [booking.id]: 0 }))
                                    }
                                    onClick={() =>
                                      setDraftRating((prev) => ({ ...prev, [booking.id]: star }))
                                    }
                                    className="rounded p-0.5 transition hover:scale-110"
                                    aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                  >
                                    <Star
                                      className={`h-4 w-4 ${
                                        filled ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              onClick={() => performSubmitRating(booking.id, currentDraft)}
                              className="ss-btn-lime rounded-lg px-3 py-1.5 text-xs"
                              data-testid={`submit-rating-${booking.id}`}
                            >
                              Submit ({currentDraft}/5)
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancellation Confirmation Modal */}
      {cancelTarget && cancelPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setCancelTarget(null)}
          />
          <div className="ss-card relative z-10 w-full max-w-md rounded-2xl p-6 shadow-2xl animate-view-enter">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600/15 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">Cancel Session {cancelTarget.id}?</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  You are cancelling <strong>{cancelTarget.skillTitle}</strong> scheduled for{' '}
                  {formatDateShort(cancelTarget.startTime)} at {formatTimeRange(cancelTarget.startTime, cancelTarget.endTime)}.
                </p>
              </div>
            </div>

            <div className="ss-surface mt-4 space-y-2 rounded-xl p-3.5 text-xs">
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Original Cost</span>
                <span className="font-mono-num font-semibold">{cancelTarget.creditCost} credits</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Policy Applied</span>
                <span className="font-semibold text-right">{cancelPreview.ratePercent}% refund</span>
              </div>
              <div className="flex justify-between border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-semibold">Credits Refunded</span>
                <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent-lime)' }}>
                  +{cancelPreview.refundAmount} credit{cancelPreview.refundAmount === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {cancelPreview.ruleLabel}. The reserved slot will reopen in the marketplace.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="ss-surface rounded-xl px-4 py-2 text-xs font-semibold hover:opacity-90"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
                data-testid="confirm-cancel-button"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
