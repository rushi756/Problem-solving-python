import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Coins,
  Compass,
  GraduationCap,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import {
  getMemberById,
  getOfferOpenSlots,
  getOfferRatingStats,
} from '../domain/engine';
import {
  formatDateShort,
  formatDateTimeFull,
  formatTimeRange,
} from '../utils/format';
import {
  AnimatedNumber,
  AvatarBadge,
  CategoryPill,
  LevelPill,
  StarRatingDisplay,
  StatusBadge,
} from '../components/UIPrimitives';

export const OverviewView: React.FC = () => {
  const {
    state,
    activeMember,
    balance,
    stats,
    ledger,
    setActiveSection,
    goToBookOffer,
  } = useSkillSwap();

  const upcomingLearnerBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.learnerId === activeMember.id && b.status === 'Booked')
        .slice()
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()),
    [state.bookings, activeMember.id]
  );

  // Personalized recommendations based on previously booked categories (excluding own & fully booked)
  const recommendedOffers = useMemo(() => {
    const bookedCategories = new Set(
      state.bookings
        .filter((b) => b.learnerId === activeMember.id)
        .map((b) => b.category)
    );

    return state.offers
      .filter((offer) => offer.mentorId !== activeMember.id)
      .map((offer) => {
        const openSlots = getOfferOpenSlots(state, offer);
        const ratingStats = getOfferRatingStats(state, offer);
        const categoryMatch = bookedCategories.has(offer.category) ? 1 : 0;
        return { offer, openSlots, ratingStats, categoryMatch };
      })
      .filter((item) => item.openSlots.length > 0)
      .sort((a, b) => {
        if (b.categoryMatch !== a.categoryMatch) return b.categoryMatch - a.categoryMatch;
        return b.ratingStats.averageRating - a.ratingStats.averageRating;
      })
      .slice(0, 3);
  }, [state, activeMember.id]);

  // Real mentor leaderboard derived from completed sessions & offer ratings
  const mentorLeaderboard = useMemo(() => {
    return state.members
      .map((member) => {
        const completedTaught = state.bookings.filter(
          (b) => b.mentorId === member.id && b.status === 'Completed'
        ).length;
        const memberOffers = state.offers.filter((o) => o.mentorId === member.id);
        const openSlotCount = memberOffers.reduce(
          (sum, o) => sum + getOfferOpenSlots(state, o).length,
          0
        );
        const ratings = memberOffers
          .map((o) => getOfferRatingStats(state, o))
          .filter((r) => r.ratingCount > 0);
        const avgRating =
          ratings.length > 0
            ? Math.round(
                (ratings.reduce((sum, r) => sum + r.averageRating, 0) / ratings.length) * 10
              ) / 10
            : 0;
        return {
          member,
          completedTaught,
          offerCount: memberOffers.length,
          openSlotCount,
          avgRating,
        };
      })
      .sort((a, b) => b.completedTaught - a.completedTaught || b.avgRating - a.avgRating);
  }, [state]);

  const maxFlow = Math.max(balance, stats.earned, stats.bookedSpend, 10);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section
        className="ss-card relative overflow-hidden rounded-2xl p-6 sm:p-7"
        style={{
          background:
            'radial-gradient(circle at top right, rgba(242, 184, 184, 0.32), transparent 50%), radial-gradient(circle at bottom left, rgba(255, 224, 220, 0.42), transparent 52%), var(--bg-card)',
        }}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}>
              <Sparkles className="h-3 w-3" />
              <span>Teach one hour. Learn one hour. Keep every credit honest.</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome back, {activeMember.name}.
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              Every skill has value. Discover what you can learn and what you can teach.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSection('marketplace')}
              className="ss-btn-lime inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
            >
              <Compass className="h-4 w-4" />
              <span>Explore Marketplace</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('mentor')}
              className="ss-surface inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold hover:opacity-90"
            >
              <GraduationCap className="h-4 w-4 text-[#335C67]" />
              <span>Mentor Desk</span>
            </button>
          </div>
        </div>
      </section>

      {/* A. Credit Summary + B. Learning Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Available Credits
            </span>
            <span className="rounded-lg p-1.5" style={{ backgroundColor: 'var(--accent-lime-dim)', color: 'var(--accent-lime)' }}>
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={balance} className="text-3xl font-bold" />
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              credits
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            10 starting + {balance - stats.startingCredits >= 0 ? `+${balance - stats.startingCredits}` : balance - stats.startingCredits} ledger net
          </p>
        </div>

        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Credits Earned
            </span>
            <span className="rounded-lg bg-emerald-600/12 p-1.5 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={stats.earned} className="text-3xl font-bold text-[#2E7D5B]" />
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              from teaching
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {stats.sessionsTaughtCount} session{stats.sessionsTaughtCount === 1 ? '' : 's'} taught &amp; completed
          </p>
        </div>

        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Credits Spent
            </span>
            <span className="rounded-lg p-1.5" style={{ backgroundColor: 'var(--accent-violet-dim)', color: 'var(--accent-violet)' }}>
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={stats.netSpent} className="text-3xl font-bold" />
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              net spent
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {stats.bookedSpend} booked · {stats.refunded} refunded
          </p>
        </div>

        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Learning Progress
            </span>
            <span className="rounded-lg bg-[#335C67]/12 p-1.5 text-[#335C67]">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={stats.completedLearningCount} className="text-3xl font-bold" />
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              completed
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {stats.totalBooked} total booked · {stats.activeBookingsCount}/3 active upcoming
          </p>
        </div>
      </section>

      {/* Credit Flow Visualization + Learning Stats Summary */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ss-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold">Time-Credit Ledger Summary</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Real-time breakdown computed directly from {activeMember.name}&apos;s ledger
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('wallet')}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent-lime)' }}
            >
              Open Wallet <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {[
              { label: 'Starting Grant', value: stats.startingCredits, color: '#9D6265' },
              { label: 'Earned Teaching', value: stats.earned, color: '#2E7D5B' },
              { label: 'Gross Booked', value: stats.bookedSpend, color: '#C85558' },
              { label: 'Refunds Returned', value: stats.refunded, color: '#335C67' },
              { label: 'Current Balance', value: balance, color: '#B34346' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>{bar.label}</span>
                  <span className="font-mono-num font-semibold">{bar.value} credits</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#9E2A2B]/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, (bar.value / maxFlow) * 100)}%`,
                      backgroundColor: bar.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total Booked</p>
              <p className="font-mono-num text-lg font-bold">{stats.totalBooked}</p>
            </div>
            <div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Completed Learned</p>
              <p className="font-mono-num text-lg font-bold">{stats.completedLearningCount}</p>
            </div>
            <div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Sessions Taught</p>
              <p className="font-mono-num text-lg font-bold">{stats.sessionsTaughtCount}</p>
            </div>
            <div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Upcoming</p>
              <p className="font-mono-num text-lg font-bold">{stats.activeBookingsCount}</p>
            </div>
          </div>
        </div>

        {/* D. Recent Activity */}
        <div className="ss-card rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold">Recent Activity</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Bookings, refunds &amp; earnings
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('wallet')}
              className="text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent-violet)' }}
            >
              View all
            </button>
          </div>

          {ledger.length === 0 ? (
            <div className="ss-surface rounded-xl p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No credit activity yet for {activeMember.name}. Book a session or teach a peer to start!
            </div>
          ) : (
            <div className="space-y-2.5">
              {ledger.slice(0, 5).map((entry) => (
                <div key={entry.id} className="ss-surface flex items-center justify-between gap-3 rounded-xl p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor:
                            entry.type === 'Earning'
                              ? 'var(--accent-lime-dim)'
                              : entry.type === 'Refund'
                                ? 'rgba(56, 189, 248, 0.14)'
                                : 'var(--accent-violet-dim)',
                          color:
                            entry.type === 'Earning'
                              ? 'var(--accent-lime)'
                              : entry.type === 'Refund'
                                ? '#38BDF8'
                                : 'var(--accent-violet)',
                        }}
                      >
                        {entry.type}
                      </span>
                      <span className="truncate text-xs font-semibold">{entry.relatedSkill}</span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {entry.bookingId} · {formatDateTimeFull(entry.timestamp)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className="font-mono-num text-sm font-bold"
                      style={{ color: entry.amount >= 0 ? 'var(--accent-lime)' : '#F87171' }}
                    >
                      {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}c
                    </p>
                    <p className="font-mono-num text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Bal: {entry.balanceAfter}c
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* C. Upcoming Sessions + E. Top Mentors */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ss-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#335C67]" />
              <h3 className="font-display text-base font-bold">Upcoming Sessions</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('sessions')}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent-violet)' }}
            >
              Manage sessions <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingLearnerBookings.length === 0 ? (
            <div className="ss-surface flex flex-col items-center justify-center rounded-xl p-6 text-center">
              <p className="text-sm font-medium">No upcoming booked sessions</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Browse the Skill Marketplace to book one of your 3 active learner slots.
              </p>
              <button
                type="button"
                onClick={() => setActiveSection('marketplace')}
                className="ss-btn-lime mt-3 rounded-xl px-3.5 py-2 text-xs"
              >
                Browse Skills
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingLearnerBookings.map((booking) => {
                const mentor = getMemberById(state, booking.mentorId);
                return (
                  <div
                    key={booking.id}
                    className="ss-surface flex flex-col justify-between gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--accent-violet)' }}>
                          {booking.id}
                        </span>
                        <span className="font-semibold text-sm">{booking.skillTitle}</span>
                      </div>
                      <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Mentor: <span className="font-medium">{mentor?.name}</span> · {formatDateShort(booking.startTime)} ·{' '}
                        {formatTimeRange(booking.startTime, booking.endTime)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        {booking.creditCost}c
                      </span>
                      <StatusBadge status={booking.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Available Mentors & Leaderboard */}
        <div className="ss-card rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#C85558]" />
              <h3 className="font-display text-base font-bold">Community Mentors</h3>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              By completed sessions
            </span>
          </div>

          <div className="space-y-2.5">
            {mentorLeaderboard.map((item, idx) => (
              <div key={item.member.id} className="ss-surface flex items-center justify-between gap-3 rounded-xl p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-num w-4 text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    #{idx + 1}
                  </span>
                  <AvatarBadge member={item.member} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {item.member.name}{' '}
                      {item.member.id === activeMember.id && (
                        <span className="text-[10px]" style={{ color: 'var(--accent-lime)' }}>
                          (You)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {item.offerCount} offers · {item.openSlotCount} open slots
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <StarRatingDisplay rating={item.avgRating} />
                  <p className="font-mono-num mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {item.completedTaught} taught
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E. Skill Discovery — Recommended Offers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold">Recommended For You</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Open peer skill offers tailored to your booked categories and top community ratings
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('marketplace')}
            className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            style={{ color: 'var(--accent-lime)' }}
          >
            See all {state.offers.length} offers <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {recommendedOffers.map(({ offer, openSlots, ratingStats }) => {
            const mentor = getMemberById(state, offer.mentorId);
            return (
              <div key={offer.id} className="ss-card-interactive flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <CategoryPill category={offer.category} />
                    <LevelPill level={offer.level} />
                  </div>
                  <h4 className="font-display mt-3 text-base font-bold">{offer.title}</h4>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {offer.description}
                  </p>
                </div>

                <div className="mt-4 space-y-3 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      {mentor && <AvatarBadge member={mentor} size="sm" />}
                      <span className="font-medium">{mentor?.name}</span>
                    </div>
                    <StarRatingDisplay rating={ratingStats.averageRating} count={ratingStats.ratingCount} />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-xs">
                      <span className="font-mono-num font-bold" style={{ color: 'var(--accent-lime)' }}>
                        {offer.creditCost} credit{offer.creditCost === 1 ? '' : 's'}
                      </span>
                      <span className="ml-2" style={{ color: 'var(--text-muted)' }}>
                        · {offer.duration}m · {openSlots.length} open
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToBookOffer(offer.id)}
                      className="ss-btn-lime rounded-lg px-3 py-1.5 text-xs"
                    >
                      Book
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform Active Pulse Footer */}
      <section className="ss-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#335C67]" />
          <span>
            Active Marketplace: <strong style={{ color: 'var(--text-primary)' }}>{state.offers.length}</strong> peer offers across{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{state.members.length}</strong> demo members
          </span>
        </div>
        <span>Local persistence enabled · Switch members in header to test both sides</span>
      </section>
    </div>
  );
};
