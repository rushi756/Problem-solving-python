import {
  ActionResult,
  AppState,
  Booking,
  CATEGORIES,
  Category,
  DURATIONS,
  DurationMinutes,
  LEVELS,
  LedgerEntry,
  Level,
  Member,
  SkillOffer,
  TimeSlot,
  Transaction,
} from './types.js';

export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function getMemberById(state: AppState, memberId: string): Member | undefined {
  return state.members.find((m) => m.id === memberId);
}

export function getOfferById(state: AppState, offerId: string): SkillOffer | undefined {
  return state.offers.find((o) => o.id === offerId);
}

export function getMemberBalance(state: AppState, memberId: string): number {
  const member = getMemberById(state, memberId);
  if (!member) return 0;
  const ledgerSum = state.transactions
    .filter((tx) => tx.memberId === memberId)
    .reduce((sum, tx) => sum + tx.amount, 0);
  return member.startingCredits + ledgerSum;
}

export function getMemberStats(state: AppState, memberId: string) {
  const member = getMemberById(state, memberId);
  const startingCredits = member?.startingCredits ?? 10;
  const memberTxns = state.transactions.filter((tx) => tx.memberId === memberId);
  const earned = memberTxns
    .filter((tx) => tx.type === 'Earning')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const bookedSpend = memberTxns
    .filter((tx) => tx.type === 'Booking')
    .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  const refunded = memberTxns
    .filter((tx) => tx.type === 'Refund')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const netSpent = bookedSpend - refunded;
  const currentBalance = startingCredits + memberTxns.reduce((sum, tx) => sum + tx.amount, 0);

  const learnerBookings = state.bookings.filter((b) => b.learnerId === memberId);
  const mentorBookings = state.bookings.filter((b) => b.mentorId === memberId);

  return {
    startingCredits,
    currentBalance,
    earned,
    bookedSpend,
    refunded,
    netSpent,
    totalBooked: learnerBookings.length,
    activeBookingsCount: learnerBookings.filter((b) => b.status === 'Booked').length,
    completedLearningCount: learnerBookings.filter((b) => b.status === 'Completed').length,
    cancelledLearningCount: learnerBookings.filter((b) => b.status === 'Cancelled').length,
    sessionsTaughtCount: mentorBookings.filter((b) => b.status === 'Completed').length,
    upcomingTeachingCount: mentorBookings.filter((b) => b.status === 'Booked').length,
  };
}

export function getMemberLedger(state: AppState, memberId: string): LedgerEntry[] {
  const member = getMemberById(state, memberId);
  if (!member) return [];

  const chronological = state.transactions
    .filter((tx) => tx.memberId === memberId)
    .slice()
    .sort((a, b) => {
      const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });

  let runningBalance = member.startingCredits;
  const withBalances: LedgerEntry[] = chronological.map((tx) => {
    runningBalance += tx.amount;
    const booking = state.bookings.find((b) => b.id === tx.bookingId);
    return {
      ...tx,
      balanceAfter: runningBalance,
      relatedSkill: booking?.skillTitle ?? tx.description,
    };
  });

  // Newest first for UI display
  return withBalances.reverse();
}

export function isSlotOccupied(state: AppState, slotId: string): boolean {
  return state.bookings.some((b) => b.slotId === slotId && b.status === 'Booked');
}

export function getOfferOpenSlots(
  state: AppState,
  offer: SkillOffer,
  now: number = Date.now()
): TimeSlot[] {
  return offer.slots
    .filter((slot) => {
      const startMs = new Date(slot.startTime).getTime();
      return startMs > now && !isSlotOccupied(state, slot.id);
    })
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

export function getOfferRatingStats(state: AppState, offer: SkillOffer): {
  averageRating: number;
  ratingCount: number;
} {
  const bookingRatings = state.bookings
    .filter((b) => b.offerId === offer.id && b.rating !== null)
    .map((b) => b.rating as number);

  const allRatings = [...offer.seedRatings, ...bookingRatings];
  if (allRatings.length === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const sum = allRatings.reduce((acc, r) => acc + r, 0);
  return {
    averageRating: Math.round((sum / allRatings.length) * 10) / 10,
    ratingCount: allRatings.length,
  };
}

export function validateBooking(
  state: AppState,
  params: { learnerId: string; offerId: string; slotId: string; now?: number }
): { valid: true; offer: SkillOffer; slot: TimeSlot } | { valid: false; error: string } {
  const now = params.now ?? Date.now();
  const learner = getMemberById(state, params.learnerId);
  if (!learner) {
    return { valid: false, error: 'Selected member profile was not found.' };
  }

  const offer = getOfferById(state, params.offerId);
  if (!offer) {
    return { valid: false, error: 'The selected skill offer does not exist.' };
  }

  // 1. Self-booking check
  if (offer.mentorId === params.learnerId) {
    return { valid: false, error: 'Self-booking is not allowed: you cannot book your own skill offer.' };
  }

  // 2. Slot lookup
  const slot = offer.slots.find((s) => s.id === params.slotId);
  if (!slot) {
    return { valid: false, error: 'The selected time slot was not found for this offer.' };
  }

  // 3. Past slot check
  const slotStartMs = new Date(slot.startTime).getTime();
  const slotEndMs = new Date(slot.endTime).getTime();
  if (Number.isNaN(slotStartMs) || slotStartMs <= now) {
    return { valid: false, error: 'This time slot is in the past and cannot be booked.' };
  }

  // 4. Slot already occupied check
  if (isSlotOccupied(state, slot.id)) {
    return { valid: false, error: 'This slot is already taken by another learner.' };
  }

  // 5. Max 3 active bookings check
  const activeBookings = state.bookings.filter(
    (b) => b.learnerId === params.learnerId && b.status === 'Booked'
  );
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      valid: false,
      error: `Booking limit reached: you already hold ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one before booking another.`,
    };
  }

  // 6. Overlap check accounting for duration (start & end time)
  const conflict = activeBookings.find((b) => {
    const existingStart = new Date(b.startTime).getTime();
    const existingEnd = new Date(b.endTime).getTime();
    return existingStart < slotEndMs && slotStartMs < existingEnd;
  });
  if (conflict) {
    return {
      valid: false,
      error: `Time overlap detected: this slot conflicts with your existing booking "${conflict.skillTitle}" (${conflict.id}).`,
    };
  }

  // 7. Credit sufficiency check
  const balance = getMemberBalance(state, params.learnerId);
  if (balance < offer.creditCost) {
    return {
      valid: false,
      error: `Insufficient credits: "${offer.title}" costs ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'}, but your current balance is ${balance}.`,
    };
  }

  return { valid: true, offer, slot };
}

export function bookSession(
  state: AppState,
  params: { learnerId: string; offerId: string; slotId: string; now?: number }
): ActionResult<{ booking: Booking; transaction: Transaction }> {
  const now = params.now ?? Date.now();
  const check = validateBooking(state, { ...params, now });
  if (!check.valid) {
    return { ok: false, state, error: check.error };
  }

  const { offer, slot } = check;
  const bookingId = `BK-${state.nextBookingSeq}`;
  const txnId = `TXN-${state.nextTxnSeq}`;
  const timestamp = new Date(now).toISOString();

  const booking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId: params.learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    category: offer.category,
    startTime: slot.startTime,
    endTime: slot.endTime,
    duration: offer.duration,
    creditCost: offer.creditCost,
    status: 'Booked',
    rating: null,
    createdAt: timestamp,
  };

  const transaction: Transaction = {
    id: txnId,
    memberId: params.learnerId,
    bookingId,
    type: 'Booking',
    amount: -offer.creditCost,
    timestamp,
    description: `Booked ${offer.title}`,
  };

  const nextState: AppState = {
    ...state,
    bookings: [booking, ...state.bookings],
    transactions: [...state.transactions, transaction],
    nextBookingSeq: state.nextBookingSeq + 1,
    nextTxnSeq: state.nextTxnSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    data: { booking, transaction },
    message: `Booking confirmed! ID ${bookingId} — ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'} deducted.`,
  };
}

export function calculateRefund(
  booking: Booking,
  now: number = Date.now()
): { refundAmount: number; ratePercent: 100 | 50; ruleLabel: string } {
  const startMs = new Date(booking.startTime).getTime();
  const msUntilStart = startMs - now;
  if (msUntilStart >= TWO_HOURS_MS) {
    return {
      refundAmount: booking.creditCost,
      ratePercent: 100,
      ruleLabel: '100% refund (cancelled at least 2 hours before start)',
    };
  }
  return {
    refundAmount: Math.floor(booking.creditCost * 0.5),
    ratePercent: 50,
    ruleLabel: '50% refund rounded down (cancelled less than 2 hours before start)',
  };
}

export function cancelSession(
  state: AppState,
  params: { actorId: string; bookingId: string; now?: number }
): ActionResult<{ booking: Booking; transaction: Transaction; refundAmount: number; ratePercent: number }> {
  const now = params.now ?? Date.now();
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, error: 'Booking record not found.' };
  }
  if (booking.learnerId !== params.actorId) {
    return { ok: false, state, error: 'Only the learner who booked this session can cancel it.' };
  }
  if (booking.status === 'Cancelled') {
    return { ok: false, state, error: 'This session has already been cancelled.' };
  }
  if (booking.status === 'Completed') {
    return { ok: false, state, error: 'Completed sessions cannot be cancelled.' };
  }

  const { refundAmount, ratePercent, ruleLabel } = calculateRefund(booking, now);
  const timestamp = new Date(now).toISOString();
  const txnId = `TXN-${state.nextTxnSeq}`;

  const updatedBooking: Booking = {
    ...booking,
    status: 'Cancelled',
    cancelledAt: timestamp,
    refundAmount,
  };

  const transaction: Transaction = {
    id: txnId,
    memberId: booking.learnerId,
    bookingId: booking.id,
    type: 'Refund',
    amount: refundAmount,
    timestamp,
    description: `Refund for ${booking.skillTitle} (${ratePercent}% rule)`,
  };

  const nextState: AppState = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === booking.id ? updatedBooking : b)),
    transactions: [...state.transactions, transaction],
    nextTxnSeq: state.nextTxnSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    data: { booking: updatedBooking, transaction, refundAmount, ratePercent },
    message: `Session ${booking.id} cancelled. ${refundAmount} credit${refundAmount === 1 ? '' : 's'} refunded (${ruleLabel}). Slot reopened.`,
  };
}

export function completeSession(
  state: AppState,
  params: { actorId: string; bookingId: string; now?: number }
): ActionResult<{ booking: Booking; transaction: Transaction }> {
  const now = params.now ?? Date.now();
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, error: 'Booking record not found.' };
  }
  if (booking.mentorId !== params.actorId) {
    return { ok: false, state, error: 'Only the session mentor can mark this session Completed.' };
  }
  if (booking.status === 'Cancelled') {
    return { ok: false, state, error: 'Cancelled sessions cannot be marked Completed.' };
  }
  if (booking.status === 'Completed') {
    return { ok: false, state, error: 'This session has already been marked Completed.' };
  }

  const startMs = new Date(booking.startTime).getTime();
  if (now < startMs) {
    return {
      ok: false,
      state,
      error: 'Session cannot be completed before its scheduled start time.',
    };
  }

  const timestamp = new Date(now).toISOString();
  const txnId = `TXN-${state.nextTxnSeq}`;

  const updatedBooking: Booking = {
    ...booking,
    status: 'Completed',
    completedAt: timestamp,
  };

  const transaction: Transaction = {
    id: txnId,
    memberId: booking.mentorId,
    bookingId: booking.id,
    type: 'Earning',
    amount: booking.creditCost,
    timestamp,
    description: `Taught ${booking.skillTitle}`,
  };

  const nextState: AppState = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === booking.id ? updatedBooking : b)),
    transactions: [...state.transactions, transaction],
    nextTxnSeq: state.nextTxnSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    data: { booking: updatedBooking, transaction },
    message: `Session ${booking.id} completed! +${booking.creditCost} credit${booking.creditCost === 1 ? '' : 's'} added to your Credit Wallet.`,
  };
}

export function submitRating(
  state: AppState,
  params: { actorId: string; bookingId: string; rating: number }
): ActionResult<{ booking: Booking; averageRating: number }> {
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, error: 'Booking record not found.' };
  }
  if (booking.learnerId !== params.actorId) {
    return { ok: false, state, error: 'Only the learner of this session can submit a rating.' };
  }
  if (booking.status !== 'Completed') {
    return { ok: false, state, error: 'You can only rate a session after it is Completed.' };
  }
  if (booking.rating !== null) {
    return { ok: false, state, error: 'You have already submitted a rating for this session.' };
  }
  if (!Number.isInteger(params.rating) || params.rating < 1 || params.rating > 5) {
    return { ok: false, state, error: 'Rating must be a whole number between 1 and 5.' };
  }

  const updatedBooking: Booking = {
    ...booking,
    rating: params.rating,
  };

  const nextState: AppState = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === booking.id ? updatedBooking : b)),
  };

  const offer = getOfferById(nextState, booking.offerId);
  const averageRating = offer ? getOfferRatingStats(nextState, offer).averageRating : params.rating;

  return {
    ok: true,
    state: nextState,
    data: { booking: updatedBooking, averageRating },
    message: `Thank you! Rated "${booking.skillTitle}" ${params.rating}/5 stars.`,
  };
}

export function createSkillOffer(
  state: AppState,
  params: {
    mentorId: string;
    title: string;
    category: string;
    description: string;
    level: string;
    duration: number;
    creditCost: number;
    slotStartTimes: string[];
    now?: number;
  }
): ActionResult<{ offer: SkillOffer }> {
  const now = params.now ?? Date.now();
  const mentor = getMemberById(state, params.mentorId);
  if (!mentor) {
    return { ok: false, state, error: 'Mentor profile not found.' };
  }

  const title = params.title.trim();
  if (!title) {
    return { ok: false, state, error: 'Skill title cannot be empty.' };
  }

  const description = params.description.trim();
  if (!description) {
    return { ok: false, state, error: 'Skill description cannot be empty.' };
  }

  if (!CATEGORIES.includes(params.category as Category)) {
    return { ok: false, state, error: 'Please select a valid skill category.' };
  }

  if (!LEVELS.includes(params.level as Level)) {
    return { ok: false, state, error: 'Level must be Beginner, Intermediate, or Advanced.' };
  }

  if (!DURATIONS.includes(params.duration as DurationMinutes)) {
    return { ok: false, state, error: 'Duration must be either 30 or 60 minutes.' };
  }

  if (!Number.isInteger(params.creditCost) || params.creditCost < 1 || params.creditCost > 5) {
    return { ok: false, state, error: 'Credit cost must be a whole number between 1 and 5.' };
  }

  if (!params.slotStartTimes || params.slotStartTimes.length === 0) {
    return { ok: false, state, error: 'At least one future time slot is required.' };
  }

  const seenStartMs = new Set<number>();
  const builtSlots: TimeSlot[] = [];
  let slotSeq = state.nextSlotSeq;

  for (const rawTime of params.slotStartTimes) {
    const startMs = new Date(rawTime).getTime();
    if (Number.isNaN(startMs)) {
      return { ok: false, state, error: 'One of the provided time slots has an invalid date or time.' };
    }
    if (startMs <= now) {
      return { ok: false, state, error: 'Time slots in the past are not allowed. Choose future dates and times.' };
    }
    if (seenStartMs.has(startMs)) {
      return { ok: false, state, error: 'Duplicate time slots are not allowed on the same offer.' };
    }
    seenStartMs.add(startMs);

    const endMs = startMs + params.duration * 60 * 1000;
    builtSlots.push({
      id: `slot-${slotSeq++}`,
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
    });
  }

  builtSlots.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const offerId = `off-${state.nextOfferSeq}`;
  const offer: SkillOffer = {
    id: offerId,
    mentorId: params.mentorId,
    title,
    category: params.category as Category,
    description,
    level: params.level as Level,
    duration: params.duration as DurationMinutes,
    creditCost: params.creditCost,
    slots: builtSlots,
    seedRatings: [],
  };

  const nextState: AppState = {
    ...state,
    offers: [offer, ...state.offers],
    nextOfferSeq: state.nextOfferSeq + 1,
    nextSlotSeq: slotSeq,
  };

  return {
    ok: true,
    state: nextState,
    data: { offer },
    message: `Skill offer "${offer.title}" published to the Skill Marketplace with ${builtSlots.length} open slot${builtSlots.length === 1 ? '' : 's'}.`,
  };
}
