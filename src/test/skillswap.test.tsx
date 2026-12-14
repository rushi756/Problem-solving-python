import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  bookSession,
  cancelSession,
  completeSession,
  createSkillOffer,
  getMemberBalance,
  getMemberLedger,
  getOfferOpenSlots,
  getOfferRatingStats,
  isSlotOccupied,
  submitRating,
} from '../domain/engine';
import { createSeedState } from '../domain/seed';
import { loadAppState, resetAppState, saveAppState } from '../domain/storage';
import App from '../App';

describe('SkillSwap Complete Functional Test Suite (TEST 01 - TEST 20)', () => {
  const fixedNow = new Date('2026-12-14T10:00:00.000Z').getTime();

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('TEST 01: Book a 3-credit session with 10 credits -> balance becomes 7 and ledger updates', () => {
    const state = createSeedState(fixedNow);
    expect(getMemberBalance(state, 'mem-aarav')).toBe(10);

    // Java Fundamentals (off-2) costs 3 credits, mentor Kabir, has open slots
    const javaOffer = state.offers.find((o) => o.id === 'off-2')!;
    const openSlots = getOfferOpenSlots(state, javaOffer, fixedNow);
    expect(openSlots.length).toBeGreaterThan(0);

    const res = bookSession(state, {
      learnerId: 'mem-aarav',
      offerId: javaOffer.id,
      slotId: openSlots[0].id,
      now: fixedNow,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(getMemberBalance(res.state, 'mem-aarav')).toBe(7);
    // Mentor does NOT receive credits at booking time
    expect(getMemberBalance(res.state, 'mem-kabir')).toBe(getMemberBalance(state, 'mem-kabir'));

    const ledger = getMemberLedger(res.state, 'mem-aarav');
    expect(ledger[0].type).toBe('Booking');
    expect(ledger[0].amount).toBe(-3);
    expect(ledger[0].balanceAfter).toBe(7);
  });

  it('TEST 02: Book a 5-credit session with 4 credits -> rejected due to insufficient credits', () => {
    let state = createSeedState(fixedNow);
    // Aarav starts with 10. Book two 3-credit sessions at distinct times -> balance becomes 4
    const off2 = state.offers.find((o) => o.id === 'off-2')!; // cost 3
    const off6 = state.offers.find((o) => o.id === 'off-6')!; // cost 3
    const off8 = state.offers.find((o) => o.id === 'off-8')!; // Startup Fundamentals cost 5

    const slotA = getOfferOpenSlots(state, off2, fixedNow)[0];
    const r1 = bookSession(state, { learnerId: 'mem-aarav', offerId: off2.id, slotId: slotA.id, now: fixedNow });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;

    const slotB = getOfferOpenSlots(state, off6, fixedNow)[0];
    const r2 = bookSession(state, { learnerId: 'mem-aarav', offerId: off6.id, slotId: slotB.id, now: fixedNow });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;

    expect(getMemberBalance(state, 'mem-aarav')).toBe(4);

    const slotC = getOfferOpenSlots(state, off8, fixedNow)[0];
    const r3 = bookSession(state, { learnerId: 'mem-aarav', offerId: off8.id, slotId: slotC.id, now: fixedNow });
    expect(r3.ok).toBe(false);
    if (r3.ok) return;
    expect(r3.error.toLowerCase()).toContain('insufficient credits');
    expect(getMemberBalance(r3.state, 'mem-aarav')).toBe(4);
  });

  it('TEST 03: Attempt to book your own offer -> rejected', () => {
    const state = createSeedState(fixedNow);
    const aaravOffer = state.offers.find((o) => o.mentorId === 'mem-aarav')!;
    const openSlot = getOfferOpenSlots(state, aaravOffer, fixedNow)[0];

    const res = bookSession(state, {
      learnerId: 'mem-aarav',
      offerId: aaravOffer.id,
      slotId: openSlot.id,
      now: fixedNow,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.toLowerCase()).toContain('own skill offer');
  });

  it('TEST 04: Attempt to book an occupied slot -> rejected', () => {
    const state = createSeedState(fixedNow);
    // BK-1008 occupies off-10 (Photography) slot[0]
    const photoOffer = state.offers.find((o) => o.id === 'off-10')!;
    expect(getOfferOpenSlots(state, photoOffer, fixedNow).length).toBe(0);
    expect(isSlotOccupied(state, photoOffer.slots[0].id)).toBe(true);

    const res = bookSession(state, {
      learnerId: 'mem-aarav',
      offerId: photoOffer.id,
      slotId: photoOffer.slots[0].id,
      now: fixedNow,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.toLowerCase()).toContain('already taken');
  });

  it('TEST 05: Hold 3 active bookings and attempt a fourth -> rejected', () => {
    let state = createSeedState(fixedNow);
    // Book 3 inexpensive non-overlapping offers for Aarav
    const off4 = state.offers.find((o) => o.id === 'off-4')!; // cost 2
    const off5 = state.offers.find((o) => o.id === 'off-5')!; // cost 2
    const off11 = state.offers.find((o) => o.id === 'off-11')!; // cost 1
    const off14 = state.offers.find((o) => o.id === 'off-14')!; // cost 2

    const s1 = getOfferOpenSlots(state, off4, fixedNow)[0];
    const r1 = bookSession(state, { learnerId: 'mem-aarav', offerId: off4.id, slotId: s1.id, now: fixedNow });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;

    const s2 = getOfferOpenSlots(state, off5, fixedNow)[0];
    const r2 = bookSession(state, { learnerId: 'mem-aarav', offerId: off5.id, slotId: s2.id, now: fixedNow });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;

    const s3 = getOfferOpenSlots(state, off11, fixedNow)[1]; // non-overlapping slot
    const r3 = bookSession(state, { learnerId: 'mem-aarav', offerId: off11.id, slotId: s3.id, now: fixedNow });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    state = r3.state;

    // 4th booking attempt
    const s4 = getOfferOpenSlots(state, off14, fixedNow)[0];
    const r4 = bookSession(state, { learnerId: 'mem-aarav', offerId: off14.id, slotId: s4.id, now: fixedNow });
    expect(r4.ok).toBe(false);
    if (r4.ok) return;
    expect(r4.error.toLowerCase()).toContain('3 active bookings');
  });

  it('TEST 06: Book two sessions with overlapping times -> second booking rejected', () => {
    let state = createSeedState(fixedNow);
    // off-2 (Java, 60m) has slot at +1440m; off-3 (UI/UX, 60m) has slot at +1470m (30m overlap!)
    const off2 = state.offers.find((o) => o.id === 'off-2')!;
    const off3 = state.offers.find((o) => o.id === 'off-3')!;

    const javaSlot1440 = off2.slots.find(
      (s) => new Date(s.startTime).getTime() === fixedNow + 1440 * 60000
    )!;
    const uiuxSlot1470 = off3.slots.find(
      (s) => new Date(s.startTime).getTime() === fixedNow + 1470 * 60000
    )!;

    const r1 = bookSession(state, { learnerId: 'mem-aarav', offerId: off2.id, slotId: javaSlot1440.id, now: fixedNow });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;

    const r2 = bookSession(state, { learnerId: 'mem-aarav', offerId: off3.id, slotId: uiuxSlot1470.id, now: fixedNow });
    expect(r2.ok).toBe(false);
    if (r2.ok) return;
    expect(r2.error.toLowerCase()).toContain('overlap');
  });

  it('TEST 07: Cancel a 3-credit session 5 hours before start -> full refund of 3 credits', () => {
    const state = createSeedState(fixedNow);
    // BK-1006: Ananya booked Python (3c) at +5h; Ananya balance is 7
    expect(getMemberBalance(state, 'mem-ananya')).toBe(7);

    const res = cancelSession(state, {
      actorId: 'mem-ananya',
      bookingId: 'BK-1006',
      now: fixedNow,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.refundAmount).toBe(3);
    expect(getMemberBalance(res.state, 'mem-ananya')).toBe(10);
  });

  it('TEST 08: Cancel a 3-credit session 1 hour before start -> 50% floored refund of 1 credit', () => {
    const state = createSeedState(fixedNow);
    // BK-1007: Meera booked Java (3c) at +1h; Meera balance is 7
    expect(getMemberBalance(state, 'mem-meera')).toBe(7);

    const res = cancelSession(state, {
      actorId: 'mem-meera',
      bookingId: 'BK-1007',
      now: fixedNow,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.refundAmount).toBe(1);
    expect(getMemberBalance(res.state, 'mem-meera')).toBe(8);
  });

  it('TEST 09: Cancel a booked session -> slot becomes available again', () => {
    const state = createSeedState(fixedNow);
    // BK-1008 occupies Photography (off-10)
    const photoOffer = state.offers.find((o) => o.id === 'off-10')!;
    expect(getOfferOpenSlots(state, photoOffer, fixedNow).length).toBe(0);

    const cancelRes = cancelSession(state, {
      actorId: 'mem-kabir',
      bookingId: 'BK-1008',
      now: fixedNow,
    });
    expect(cancelRes.ok).toBe(true);
    if (!cancelRes.ok) return;

    const reopenedSlots = getOfferOpenSlots(cancelRes.state, photoOffer, fixedNow);
    expect(reopenedSlots.length).toBe(1);

    // Cancel again must be rejected
    const doubleCancel = cancelSession(cancelRes.state, {
      actorId: 'mem-kabir',
      bookingId: 'BK-1008',
      now: fixedNow,
    });
    expect(doubleCancel.ok).toBe(false);
  });

  it('TEST 10: Attempt to cancel a Completed session -> rejected', () => {
    const state = createSeedState(fixedNow);
    // BK-1001 is Completed for Aarav
    const res = cancelSession(state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1001',
      now: fixedNow,
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.toLowerCase()).toContain('completed sessions cannot be cancelled');
  });

  it('TEST 11: Attempt to complete a session before it starts -> rejected', () => {
    const state = createSeedState(fixedNow);
    // BK-1006 is Booked for mentor Aarav, starts in +5h
    const res = completeSession(state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1006',
      now: fixedNow,
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.toLowerCase()).toContain('before its scheduled start time');
  });

  it('TEST 12: Complete an eligible session -> mentor wallet receives credits and ledger updates', () => {
    const state = createSeedState(fixedNow);
    expect(getMemberBalance(state, 'mem-aarav')).toBe(10);

    // BK-1005 started 30m ago for mentor Aarav, cost 3
    const res = completeSession(state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1005',
      now: fixedNow,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(getMemberBalance(res.state, 'mem-aarav')).toBe(13);
    const ledger = getMemberLedger(res.state, 'mem-aarav');
    expect(ledger[0].type).toBe('Earning');
    expect(ledger[0].amount).toBe(3);
    expect(ledger[0].balanceAfter).toBe(13);

    // Cannot complete a second time
    const second = completeSession(res.state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1005',
      now: fixedNow,
    });
    expect(second.ok).toBe(false);
  });

  it('TEST 13: Attempt to complete a Cancelled session -> rejected', () => {
    const state = createSeedState(fixedNow);
    // BK-1009 is Cancelled, mentor is Ananya
    const res = completeSession(state, {
      actorId: 'mem-ananya',
      bookingId: 'BK-1009',
      now: fixedNow,
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.toLowerCase()).toContain('cancelled sessions cannot be marked completed');
  });

  it('TEST 14 & 15: Submit rating 1..5 updates offer average; submitting twice is rejected', () => {
    const state = createSeedState(fixedNow);
    // BK-1001 is Completed & unrated for Aarav on off-2 (seedRatings: [5, 4, 5], avg = 4.7)
    const offerBefore = state.offers.find((o) => o.id === 'off-2')!;
    const statsBefore = getOfferRatingStats(state, offerBefore);
    expect(statsBefore.ratingCount).toBe(3);

    const r1 = submitRating(state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1001',
      rating: 1,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const statsAfter = getOfferRatingStats(r1.state, offerBefore);
    expect(statsAfter.ratingCount).toBe(4);
    expect(statsAfter.averageRating).toBe(3.8); // (5+4+5+1)/4 = 3.75 -> 3.8

    // TEST 15: rate twice rejected
    const r2 = submitRating(r1.state, {
      actorId: 'mem-aarav',
      bookingId: 'BK-1001',
      rating: 5,
    });
    expect(r2.ok).toBe(false);
    if (r2.ok) return;
    expect(r2.error.toLowerCase()).toContain('already submitted a rating');
  });

  it('TEST 16: Create an offer without a time slot or with past slot -> rejected', () => {
    const state = createSeedState(fixedNow);

    const noSlots = createSkillOffer(state, {
      mentorId: 'mem-aarav',
      title: 'Rust Async Patterns',
      category: 'Programming',
      description: 'Deep dive into tokio and async traits.',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      slotStartTimes: [],
      now: fixedNow,
    });
    expect(noSlots.ok).toBe(false);

    const pastSlot = createSkillOffer(state, {
      mentorId: 'mem-aarav',
      title: 'Rust Async Patterns',
      category: 'Programming',
      description: 'Deep dive into tokio and async traits.',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      slotStartTimes: [new Date(fixedNow - 60000).toISOString()],
      now: fixedNow,
    });
    expect(pastSlot.ok).toBe(false);
  });

  it('TEST 17, 18, 19, 20: Member switching, LocalStorage persistence, Reset Demo Data, and Roll Number rendering', async () => {
    // Persistence check
    const initial = createSeedState(fixedNow);
    const off2 = initial.offers.find((o) => o.id === 'off-2')!;
    const slot = getOfferOpenSlots(initial, off2, fixedNow)[0];
    const booked = bookSession(initial, {
      learnerId: 'mem-aarav',
      offerId: off2.id,
      slotId: slot.id,
      now: fixedNow,
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;

    saveAppState(booked.state);
    const reloaded = loadAppState(fixedNow);
    expect(getMemberBalance(reloaded, 'mem-aarav')).toBe(7);
    expect(getMemberBalance(reloaded, 'mem-ananya')).toBe(7);

    // Render full React App & verify roll number + member switcher + reset
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Local Storage Mode/i)).toBeInTheDocument());
    expect(screen.getByTestId('roll-number-badge')).toHaveTextContent('ROLL NO: 2601040052');
    expect(screen.getByText(/Welcome back, Aarav\./i)).toBeInTheDocument();

    // Switch member to Kabir
    fireEvent.click(screen.getByTestId('member-switcher-button'));
    fireEvent.click(screen.getByRole('option', { name: /Kabir/i }));
    expect(screen.getByText(/Welcome back, Kabir\./i)).toBeInTheDocument();

    // Reset demo restores Aarav back to 10 credits
    const reset = resetAppState(fixedNow);
    expect(getMemberBalance(reset, 'mem-aarav')).toBe(10);
  });

  it('UI E2E: Navigates all 5 modules, searches/filters Marketplace, completes session on Mentor Desk, rates in My Sessions, and resets', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Local Storage Mode/i)).toBeInTheDocument());

    // 1. Skill Marketplace: opens 3D structure first, then "Open Skills" button opens regular Marketplace
    fireEvent.click(screen.getAllByRole('button', { name: /Skill Marketplace/i })[0]);
    expect(screen.getByTestId('skills-3d-entry')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('open-regular-skills-button'));
    expect(screen.getByTestId('skills-regular-section')).toBeInTheDocument();

    expect(screen.getByText('Python Programming')).toBeInTheDocument();
    expect(screen.getByText('Photography')).toBeInTheDocument();
    expect(screen.getAllByText('Fully Booked').length).toBeGreaterThan(0);

    const searchInput = screen.getByLabelText(/Search skill offers by title or mentor/i);
    fireEvent.change(searchInput, { target: { value: 'Java' } });
    expect(screen.getByText('Java Fundamentals')).toBeInTheDocument();
    expect(screen.queryByText('Python Programming')).not.toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: '' } });

    // 2. Mentor Desk: Complete eligible session BK-1005 (credits move 10 -> 13) & block pre-start BK-1006
    fireEvent.click(screen.getAllByRole('button', { name: /Mentor Desk/i })[0]);
    fireEvent.click(screen.getByTestId('complete-session-BK-1005'));
    expect(screen.getByText(/Session BK-1005 completed! \+3 credits/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('complete-session-BK-1006'));
    expect(screen.getByText(/cannot be completed before its scheduled start time/i)).toBeInTheDocument();

    // 3. Credit Wallet: shows 13 credits and Earning entry
    fireEvent.click(screen.getAllByRole('button', { name: /Credit Wallet/i })[0]);
    expect(screen.getByText(/10 \(Starting\) \+ \+3 \(Ledger\) = 13 credits/i)).toBeInTheDocument();

    // 4. My Sessions: Rate completed session BK-1001
    fireEvent.click(screen.getAllByRole('button', { name: /My Sessions/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Completed/i }));
    fireEvent.click(screen.getByTestId('submit-rating-BK-1001'));
    expect(screen.getByText(/Your Rating:/i)).toBeInTheDocument();

    // 5. Reset Demo Data modal restores 10 credits
    fireEvent.click(screen.getAllByRole('button', { name: /Reset/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reset/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /Credit Wallet/i })[0]);
    expect(screen.getByText(/10 \(Starting\) \+ \+0 \(Ledger\) = 10 credits/i)).toBeInTheDocument();

    // 6. Session Booking portal: filter Available Skills, select Java Fundamentals, confirm booking (10 -> 7)
    fireEvent.click(screen.getAllByRole('button', { name: /Session Booking/i })[0]);
    expect(screen.getByText(/Your next skill starts here\./i)).toBeInTheDocument();
    const bookingSearch = screen.getByLabelText(/Search available skills/i);
    fireEvent.change(bookingSearch, { target: { value: 'Java' } });
    fireEvent.click(screen.getByTestId('booking-skill-card-off-2'));
    fireEvent.click(screen.getByTestId('confirm-booking-button'));
    expect(screen.getByTestId('booking-confirmation')).toBeInTheDocument();
    expect(screen.getByText(/7 credits/i)).toBeInTheDocument();
  });
});
