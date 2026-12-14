import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Filter,
  Search,
  Sparkles,
  Users,
  X,
  ArrowUpDown,
  Lock,
  CalendarPlus,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import {
  getMemberById,
  getOfferOpenSlots,
  getOfferRatingStats,
} from '../domain/engine';
import { CATEGORIES, LEVELS, SkillOffer } from '../domain/types';
import { formatDateShort, formatTimeRange } from '../utils/format';
import {
  AvatarBadge,
  CategoryPill,
  EmptyState,
  LevelPill,
  StarRatingDisplay,
} from '../components/UIPrimitives';

type SortOption =
  | 'rating-desc'
  | 'cost-asc'
  | 'cost-desc'
  | 'slots-desc';

// Palette 1 exclusively for the 3D Skill Shelf entry frame
const SHELF_PALETTE_1 = {
  puce: '#540B0E',
  auburn: '#9E2A2B',
  hunyadi: '#E09F3E',
  police: '#335C67',
  vanilla: '#FFF3B0',
};

export const SkillMarketplaceView: React.FC = () => {
  const {
    state,
    activeMember,
    globalSearchQuery,
    setGlobalSearchQuery,
    goToBookOffer,
  } = useSkillSwap();

  // Always open the 3D Skill Shelf structure first before regular skills section
  const [showRegularSkills, setShowRegularSkills] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('view') === 'regular';
    }
    return false;
  });

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('rating-desc');
  const [selectedOffer, setSelectedOffer] = useState<SkillOffer | null>(null);

  // If user types in header quick-search, reveal regular filtered skills list automatically
  useEffect(() => {
    if (globalSearchQuery.trim().length > 0) {
      setShowRegularSkills(true);
    }
  }, [globalSearchQuery]);

  // Listen to messages from the embedded 3D Skill Shelf (/skills.html?embedded=1)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'skillswap:open-skills') {
        setShowRegularSkills(true);
      } else if (event.data.type === 'skillswap:book-offer' && typeof event.data.offerId === 'string') {
        goToBookOffer(event.data.offerId);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [goToBookOffer]);

  const enrichedOffers = useMemo(() => {
    const query = globalSearchQuery.trim().toLowerCase();

    return state.offers
      .map((offer) => {
        const mentor = getMemberById(state, offer.mentorId);
        const openSlots = getOfferOpenSlots(state, offer);
        const ratingStats = getOfferRatingStats(state, offer);
        const isOwnOffer = offer.mentorId === activeMember.id;
        const isFullyBooked = openSlots.length === 0;
        return {
          offer,
          mentor,
          openSlots,
          ratingStats,
          isOwnOffer,
          isFullyBooked,
        };
      })
      .filter(({ offer, mentor }) => {
        if (categoryFilter !== 'All' && offer.category !== categoryFilter) {
          return false;
        }
        if (levelFilter !== 'All' && offer.level !== levelFilter) {
          return false;
        }
        if (query) {
          const titleMatch = offer.title.toLowerCase().includes(query);
          const mentorMatch = (mentor?.name ?? '').toLowerCase().includes(query);
          const descMatch = offer.description.toLowerCase().includes(query);
          if (!titleMatch && !mentorMatch && !descMatch) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'cost-asc') return a.offer.creditCost - b.offer.creditCost;
        if (sortBy === 'cost-desc') return b.offer.creditCost - a.offer.creditCost;
        if (sortBy === 'slots-desc') return b.openSlots.length - a.openSlots.length;
        return b.ratingStats.averageRating - a.ratingStats.averageRating;
      });
  }, [state, activeMember.id, globalSearchQuery, categoryFilter, levelFilter, sortBy]);

  const clearFilters = () => {
    setGlobalSearchQuery('');
    setCategoryFilter('All');
    setLevelFilter('All');
    setSortBy('rating-desc');
  };

  const modalData = useMemo(() => {
    if (!selectedOffer) return null;
    const latestOffer = state.offers.find((o) => o.id === selectedOffer.id) ?? selectedOffer;
    return {
      offer: latestOffer,
      mentor: getMemberById(state, latestOffer.mentorId),
      openSlots: getOfferOpenSlots(state, latestOffer),
      ratingStats: getOfferRatingStats(state, latestOffer),
      isOwnOffer: latestOffer.mentorId === activeMember.id,
    };
  }, [selectedOffer, state, activeMember.id]);

  // 3D Skill Shelf entry gate (styled with Palette 1)
  if (!showRegularSkills) {
    return (
      <div className="space-y-4" data-testid="skills-3d-entry">
        <div
          className="flex flex-col gap-3 rounded-2xl border p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between"
          style={{
            background: `linear-gradient(135deg, ${SHELF_PALETTE_1.puce} 0%, ${SHELF_PALETTE_1.auburn} 100%)`,
            borderColor: 'rgba(224, 159, 62, 0.45)',
            color: SHELF_PALETTE_1.vanilla,
          }}
        >
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" style={{ color: SHELF_PALETTE_1.hunyadi }} />
              <h2 className="font-display text-lg font-bold sm:text-xl">
                Skill Marketplace — 3D Skill Shelf
              </h2>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'rgba(255, 243, 176, 0.85)' }}>
              Browse the 12 core SkillSwap topics in 3D, or open the full searchable skills marketplace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRegularSkills(true)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-md transition hover:brightness-105"
              style={{
                backgroundColor: SHELF_PALETTE_1.hunyadi,
                color: SHELF_PALETTE_1.puce,
              }}
              data-testid="open-regular-skills-button"
            >
              <span>Open Skills</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          className="overflow-hidden rounded-2xl border shadow-2xl"
          style={{
            backgroundColor: '#FAF2CF',
            borderColor: 'rgba(224, 159, 62, 0.45)',
          }}
        >
          <iframe
            src="/skills.html?embedded=1"
            title="SkillSwap 3D Skill Shelf"
            className="h-[72vh] min-h-[500px] w-full border-0"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="skills-regular-section">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold">Skill Marketplace</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Browse {state.offers.length} peer-taught sessions across 8 disciplines. Costs range from 1 to 5 time credits.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{enrichedOffers.length}</strong> of{' '}
            {state.offers.length} offers
          </span>
          <button
            type="button"
            onClick={() => setShowRegularSkills(false)}
            className="ss-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            style={{ color: 'var(--accent-lime)' }}
          >
            <Layers className="h-3.5 w-3.5" />
            3D Skill Shelf
          </button>
        </div>
      </div>

      {/* Search, Filters & Sorting Controls */}
      <div className="ss-card rounded-2xl p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search by title or mentor */}
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search by skill title or mentor name..."
              className="ss-input w-full rounded-xl py-2.5 pr-3 pl-9 text-sm"
              aria-label="Search skill offers by title or mentor"
            />
          </div>

          {/* Category Filter */}
          <div className="relative md:col-span-3">
            <Filter
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="ss-input w-full rounded-xl py-2.5 pr-3 pl-8 text-sm"
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Level Filter */}
          <div className="md:col-span-2">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="ss-input w-full rounded-xl px-3 py-2.5 text-sm"
              aria-label="Filter by level"
            >
              <option value="All">All Levels</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="relative md:col-span-2">
            <ArrowUpDown
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="ss-input w-full rounded-xl py-2.5 pr-3 pl-8 text-sm"
              aria-label="Sort skill offers"
            >
              <option value="rating-desc">Highest Rated</option>
              <option value="cost-asc">Credit Cost: Low–High</option>
              <option value="cost-desc">Credit Cost: High–Low</option>
              <option value="slots-desc">Most Open Slots</option>
            </select>
          </div>
        </div>

        {(globalSearchQuery || categoryFilter !== 'All' || levelFilter !== 'All') && (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              Active filters applied
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold hover:underline"
              style={{ color: 'var(--accent-lime)' }}
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Offer Grid */}
      {enrichedOffers.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching skill offers"
          description="Try broadening your search query or resetting category and level filters."
          action={
            <button type="button" onClick={clearFilters} className="ss-btn-lime rounded-xl px-4 py-2 text-xs">
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {enrichedOffers.map(({ offer, mentor, openSlots, ratingStats, isOwnOffer, isFullyBooked }) => (
            <article
              key={offer.id}
              className="ss-card-interactive flex flex-col justify-between rounded-2xl p-5"
              data-testid={`offer-card-${offer.id}`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CategoryPill category={offer.category} />
                    <LevelPill level={offer.level} />
                  </div>
                  <StarRatingDisplay rating={ratingStats.averageRating} count={ratingStats.ratingCount} />
                </div>

                <h3 className="font-display mt-3.5 text-lg font-bold leading-snug">{offer.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {offer.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#B0CBE6]" />
                    {offer.duration} minutes
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#B0CBE6]" />
                    {isFullyBooked ? (
                      <span className="font-semibold text-rose-400">Fully Booked</span>
                    ) : (
                      <span>
                        <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                          {openSlots.length}
                        </strong>{' '}
                        open slot{openSlots.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    {mentor && <AvatarBadge member={mentor} size="sm" />}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {mentor?.name}
                        {isOwnOffer && (
                          <span className="ml-1 text-[10px]" style={{ color: 'var(--accent-lime)' }}>
                            (Your Offer)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {mentor?.role}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-num text-base font-extrabold" style={{ color: 'var(--accent-lime)' }}>
                      {offer.creditCost}
                    </span>
                    <span className="ml-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      credit{offer.creditCost === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOffer(offer)}
                    className="ss-surface rounded-xl px-3 py-2 text-xs font-semibold hover:opacity-90"
                  >
                    Offer Details
                  </button>

                  {isFullyBooked ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Fully Booked
                    </button>
                  ) : isOwnOffer ? (
                    <button
                      type="button"
                      disabled
                      title="Members cannot book their own skill offer"
                      className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold opacity-60"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                    >
                      Your Offer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goToBookOffer(offer.id)}
                      className="ss-btn-lime inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Book Session
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Offer Details Modal */}
      {modalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setSelectedOffer(null)}
          />
          <div
            className="ss-card relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 shadow-2xl animate-view-enter"
            role="dialog"
            aria-label={`${modalData.offer.title} details`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryPill category={modalData.offer.category} />
                  <LevelPill level={modalData.offer.level} />
                  <StarRatingDisplay
                    rating={modalData.ratingStats.averageRating}
                    count={modalData.ratingStats.ratingCount}
                  />
                </div>
                <h3 className="font-display mt-2.5 text-xl font-bold">{modalData.offer.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                className="ss-surface rounded-xl p-1.5 hover:opacity-80"
                aria-label="Close offer details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {modalData.offer.description}
            </p>

            {/* Mentor Info */}
            {modalData.mentor && (
              <div className="ss-surface mt-4 flex items-start gap-3 rounded-xl p-3.5">
                <AvatarBadge member={modalData.mentor} size="md" />
                <div>
                  <p className="text-sm font-semibold">
                    Mentor: {modalData.mentor.name}{' '}
                    {modalData.isOwnOffer && (
                      <span className="text-xs" style={{ color: 'var(--accent-lime)' }}>
                        (You)
                      </span>
                    )}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--accent-violet)' }}>
                    {modalData.mentor.role}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {modalData.mentor.bio}
                  </p>
                </div>
              </div>
            )}

            {/* Key Specs */}
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="ss-surface rounded-xl p-3">
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Duration</p>
                <p className="font-mono-num mt-0.5 text-sm font-bold">{modalData.offer.duration} min</p>
              </div>
              <div className="ss-surface rounded-xl p-3">
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Credit Cost</p>
                <p className="font-mono-num mt-0.5 text-sm font-bold" style={{ color: 'var(--accent-lime)' }}>
                  {modalData.offer.creditCost} credit{modalData.offer.creditCost === 1 ? '' : 's'}
                </p>
              </div>
              <div className="ss-surface rounded-xl p-3">
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Open Slots</p>
                <p className="font-mono-num mt-0.5 text-sm font-bold">
                  {modalData.openSlots.length === 0 ? 'Fully Booked' : modalData.openSlots.length}
                </p>
              </div>
            </div>

            {/* Available Slots */}
            <div className="mt-5">
              <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Available Time Slots (Next 7 Days)
              </h4>
              {modalData.openSlots.length === 0 ? (
                <div className="ss-surface mt-2 rounded-xl p-4 text-center text-xs text-rose-400">
                  Fully Booked — no open time slots remain for this offer right now.
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {modalData.openSlots.map((slot) => (
                    <div key={slot.id} className="ss-surface flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                      <span className="font-medium">{formatDateShort(slot.startTime)}</span>
                      <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Action */}
            <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
              {modalData.isOwnOffer ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Self-booking is disabled for your own offer.
                </span>
              ) : (
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Select a slot in Session Booking to reserve your seat.
                </span>
              )}

              <button
                type="button"
                disabled={modalData.openSlots.length === 0 || modalData.isOwnOffer}
                onClick={() => {
                  const id = modalData.offer.id;
                  setSelectedOffer(null);
                  goToBookOffer(id);
                }}
                className="ss-btn-lime rounded-xl px-4 py-2 text-xs"
              >
                {modalData.openSlots.length === 0
                  ? 'Fully Booked'
                  : modalData.isOwnOffer
                    ? 'Own Offer'
                    : 'Proceed to Session Booking'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
