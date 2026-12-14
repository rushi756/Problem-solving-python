import { getSupabaseClient } from '../lib/supabase';
import { createSeedState } from './seed';
import {
  AppState,
  Booking,
  Category,
  DurationMinutes,
  Level,
  Member,
  SkillOffer,
  TimeSlot,
  Transaction,
} from './types';

interface MemberRow {
  id: string;
  name: string;
  role: string;
  bio: string;
  avatar_color: string;
  initials: string;
  starting_credits: number;
}

interface OfferRow {
  id: string;
  mentor_id: string;
  title: string;
  category: Category;
  description: string;
  level: Level;
  duration: DurationMinutes;
  credit_cost: number;
  seed_ratings: number[];
}

interface SlotRow {
  id: string;
  offer_id: string;
  start_time: string;
  end_time: string;
}

interface BookingRow {
  id: string;
  offer_id: string;
  slot_id: string;
  learner_id: string;
  mentor_id: string;
  skill_title: string;
  category: Category;
  start_time: string;
  end_time: string;
  duration: DurationMinutes;
  credit_cost: number;
  status: Booking['status'];
  rating: number | null;
  created_at: string;
  cancelled_at: string | null;
  completed_at: string | null;
  refund_amount: number | null;
}

interface TransactionRow {
  id: string;
  member_id: string;
  booking_id: string;
  type: Transaction['type'];
  amount: number;
  timestamp: string;
  description: string;
}

interface MetaRow {
  id: string;
  next_booking_seq: number;
  next_txn_seq: number;
  next_offer_seq: number;
  next_slot_seq: number;
}

function toMetaRow(state: AppState): MetaRow {
  return {
    id: 'singleton',
    next_booking_seq: state.nextBookingSeq,
    next_txn_seq: state.nextTxnSeq,
    next_offer_seq: state.nextOfferSeq,
    next_slot_seq: state.nextSlotSeq,
  };
}

function toBookingRow(b: Booking): BookingRow {
  return {
    id: b.id,
    offer_id: b.offerId,
    slot_id: b.slotId,
    learner_id: b.learnerId,
    mentor_id: b.mentorId,
    skill_title: b.skillTitle,
    category: b.category,
    start_time: b.startTime,
    end_time: b.endTime,
    duration: b.duration,
    credit_cost: b.creditCost,
    status: b.status,
    rating: b.rating,
    created_at: b.createdAt,
    cancelled_at: b.cancelledAt ?? null,
    completed_at: b.completedAt ?? null,
    refund_amount: b.refundAmount ?? null,
  };
}

function toTransactionRow(tx: Transaction): TransactionRow {
  return {
    id: tx.id,
    member_id: tx.memberId,
    booking_id: tx.bookingId,
    type: tx.type,
    amount: tx.amount,
    timestamp: tx.timestamp,
    description: tx.description,
  };
}

export async function replaceAllSupabaseState(state: AppState): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  try {
    // Clear existing child-to-parent order
    await client.from('transactions').delete().neq('id', '');
    await client.from('bookings').delete().neq('id', '');
    await client.from('time_slots').delete().neq('id', '');
    await client.from('skill_offers').delete().neq('id', '');
    await client.from('members').delete().neq('id', '');

    const memberRows: MemberRow[] = state.members.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      bio: m.bio,
      avatar_color: m.avatarColor,
      initials: m.initials,
      starting_credits: m.startingCredits,
    }));

    const offerRows: OfferRow[] = state.offers.map((o) => ({
      id: o.id,
      mentor_id: o.mentorId,
      title: o.title,
      category: o.category,
      description: o.description,
      level: o.level,
      duration: o.duration,
      credit_cost: o.creditCost,
      seed_ratings: o.seedRatings,
    }));

    const slotRows: SlotRow[] = state.offers.flatMap((o) =>
      o.slots.map((s) => ({
        id: s.id,
        offer_id: o.id,
        start_time: s.startTime,
        end_time: s.endTime,
      }))
    );

    const bookingRows = state.bookings.map(toBookingRow);
    const txnRows = state.transactions.map(toTransactionRow);

    const mRes = await client.from('members').insert(memberRows);
    if (mRes.error) return { ok: false, error: mRes.error.message };

    if (offerRows.length > 0) {
      const oRes = await client.from('skill_offers').insert(offerRows);
      if (oRes.error) return { ok: false, error: oRes.error.message };
    }
    if (slotRows.length > 0) {
      const sRes = await client.from('time_slots').insert(slotRows);
      if (sRes.error) return { ok: false, error: sRes.error.message };
    }
    if (bookingRows.length > 0) {
      const bRes = await client.from('bookings').insert(bookingRows);
      if (bRes.error) return { ok: false, error: bRes.error.message };
    }
    if (txnRows.length > 0) {
      const tRes = await client.from('transactions').insert(txnRows);
      if (tRes.error) return { ok: false, error: tRes.error.message };
    }

    const metaRes = await client.from('app_meta').upsert(toMetaRow(state));
    if (metaRes.error) return { ok: false, error: metaRes.error.message };

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Supabase seed failed' };
  }
}

export async function fetchStateFromSupabase(
  preferredActiveMemberId: string
): Promise<{ ok: true; state: AppState } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  try {
    const [mRes, oRes, sRes, bRes, tRes, metaRes] = await Promise.all([
      client.from('members').select('*'),
      client.from('skill_offers').select('*'),
      client.from('time_slots').select('*'),
      client.from('bookings').select('*').order('created_at', { ascending: false }),
      client.from('transactions').select('*').order('timestamp', { ascending: true }),
      client.from('app_meta').select('*').eq('id', 'singleton').maybeSingle(),
    ]);

    const firstError =
      mRes.error || oRes.error || sRes.error || bRes.error || tRes.error || metaRes.error;
    if (firstError) {
      return { ok: false, error: firstError.message };
    }

    const memberRows = (mRes.data ?? []) as MemberRow[];
    if (memberRows.length === 0) {
      const seed = createSeedState();
      const seedResult = await replaceAllSupabaseState(seed);
      if (!seedResult.ok) {
        return { ok: false, error: seedResult.error ?? 'Failed to seed Supabase database' };
      }
      return { ok: true, state: { ...seed, activeMemberId: preferredActiveMemberId } };
    }

    const slotsByOffer = new Map<string, TimeSlot[]>();
    for (const sr of (sRes.data ?? []) as SlotRow[]) {
      const list = slotsByOffer.get(sr.offer_id) ?? [];
      list.push({ id: sr.id, startTime: sr.start_time, endTime: sr.end_time });
      slotsByOffer.set(sr.offer_id, list);
    }

    const members: Member[] = memberRows.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      bio: m.bio,
      avatarColor: m.avatar_color,
      initials: m.initials,
      startingCredits: m.starting_credits,
    }));

    const offers: SkillOffer[] = ((oRes.data ?? []) as OfferRow[]).map((o) => ({
      id: o.id,
      mentorId: o.mentor_id,
      title: o.title,
      category: o.category,
      description: o.description,
      level: o.level,
      duration: o.duration,
      creditCost: o.credit_cost,
      slots: slotsByOffer.get(o.id) ?? [],
      seedRatings: Array.isArray(o.seed_ratings) ? o.seed_ratings : [],
    }));

    const bookings: Booking[] = ((bRes.data ?? []) as BookingRow[]).map((b) => ({
      id: b.id,
      offerId: b.offer_id,
      slotId: b.slot_id,
      learnerId: b.learner_id,
      mentorId: b.mentor_id,
      skillTitle: b.skill_title,
      category: b.category,
      startTime: b.start_time,
      endTime: b.end_time,
      duration: b.duration,
      creditCost: b.credit_cost,
      status: b.status,
      rating: b.rating,
      createdAt: b.created_at,
      cancelledAt: b.cancelled_at ?? undefined,
      completedAt: b.completed_at ?? undefined,
      refundAmount: b.refund_amount ?? undefined,
    }));

    const transactions: Transaction[] = ((tRes.data ?? []) as TransactionRow[]).map((t) => ({
      id: t.id,
      memberId: t.member_id,
      bookingId: t.booking_id,
      type: t.type,
      amount: t.amount,
      timestamp: t.timestamp,
      description: t.description,
    }));

    const meta = metaRes.data as MetaRow | null;
    const validActiveId = members.some((m) => m.id === preferredActiveMemberId)
      ? preferredActiveMemberId
      : members[0].id;

    return {
      ok: true,
      state: {
        version: 1,
        activeMemberId: validActiveId,
        members,
        offers,
        bookings,
        transactions,
        nextBookingSeq: meta?.next_booking_seq ?? 1010 + bookings.length,
        nextTxnSeq: meta?.next_txn_seq ?? 2015 + transactions.length,
        nextOfferSeq: meta?.next_offer_seq ?? 15 + offers.length,
        nextSlotSeq: meta?.next_slot_seq ?? 250,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Supabase fetch failed' };
  }
}

export async function syncBookingToSupabase(
  booking: Booking,
  transaction: Transaction,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const bRes = await client.from('bookings').insert(toBookingRow(booking));
  if (bRes.error) return { ok: false, error: bRes.error.message };

  const tRes = await client.from('transactions').insert(toTransactionRow(transaction));
  if (tRes.error) return { ok: false, error: tRes.error.message };

  await client.from('app_meta').upsert(toMetaRow(state));
  return { ok: true };
}

export async function syncCancellationToSupabase(
  booking: Booking,
  transaction: Transaction,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const bRes = await client
    .from('bookings')
    .update({
      status: booking.status,
      cancelled_at: booking.cancelledAt ?? null,
      refund_amount: booking.refundAmount ?? null,
    })
    .eq('id', booking.id);
  if (bRes.error) return { ok: false, error: bRes.error.message };

  const tRes = await client.from('transactions').insert(toTransactionRow(transaction));
  if (tRes.error) return { ok: false, error: tRes.error.message };

  await client.from('app_meta').upsert(toMetaRow(state));
  return { ok: true };
}

export async function syncCompletionToSupabase(
  booking: Booking,
  transaction: Transaction,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const bRes = await client
    .from('bookings')
    .update({
      status: booking.status,
      completed_at: booking.completedAt ?? null,
    })
    .eq('id', booking.id);
  if (bRes.error) return { ok: false, error: bRes.error.message };

  const tRes = await client.from('transactions').insert(toTransactionRow(transaction));
  if (tRes.error) return { ok: false, error: tRes.error.message };

  await client.from('app_meta').upsert(toMetaRow(state));
  return { ok: true };
}

export async function syncRatingToSupabase(booking: Booking): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const bRes = await client
    .from('bookings')
    .update({ rating: booking.rating })
    .eq('id', booking.id);
  if (bRes.error) return { ok: false, error: bRes.error.message };
  return { ok: true };
}

export async function syncNewOfferToSupabase(
  offer: SkillOffer,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const oRes = await client.from('skill_offers').insert({
    id: offer.id,
    mentor_id: offer.mentorId,
    title: offer.title,
    category: offer.category,
    description: offer.description,
    level: offer.level,
    duration: offer.duration,
    credit_cost: offer.creditCost,
    seed_ratings: offer.seedRatings,
  });
  if (oRes.error) return { ok: false, error: oRes.error.message };

  if (offer.slots.length > 0) {
    const sRes = await client.from('time_slots').insert(
      offer.slots.map((s) => ({
        id: s.id,
        offer_id: offer.id,
        start_time: s.startTime,
        end_time: s.endTime,
      }))
    );
    if (sRes.error) return { ok: false, error: sRes.error.message };
  }

  await client.from('app_meta').upsert(toMetaRow(state));
  return { ok: true };
}
