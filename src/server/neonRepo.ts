import { neon } from '@neondatabase/serverless';
import {
  bookSession,
  cancelSession,
  completeSession,
  createSkillOffer,
  submitRating,
} from '../domain/engine.js';
import { createSeedState } from '../domain/seed.js';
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
} from '../domain/types.js';

export type NeonActionPayload =
  | { type: 'book'; learnerId: string; offerId: string; slotId: string }
  | { type: 'cancel'; actorId: string; bookingId: string }
  | { type: 'complete'; actorId: string; bookingId: string }
  | { type: 'rate'; actorId: string; bookingId: string; rating: number }
  | {
      type: 'create_offer';
      mentorId: string;
      title: string;
      category: string;
      description: string;
      level: string;
      duration: number;
      creditCost: number;
      slotStartTimes: string[];
    }
  | { type: 'reset'; activeMemberId?: string };

let schemaInitialized = false;

export function getNeonDatabaseUrl(): string | null {
  const url = (process.env.DATABASE_URL ?? process.env.NEON_DATABASE_URL ?? '').trim();
  if (!url || url.includes('your-neon-host') || url.includes('user:password@')) {
    return null;
  }
  return url;
}

export async function ensureNeonSchema(databaseUrl: string): Promise<void> {
  if (schemaInitialized) return;
  const sql = neon(databaseUrl);

  await sql`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      bio TEXT NOT NULL,
      avatar_color TEXT NOT NULL,
      initials TEXT NOT NULL,
      starting_credits INTEGER NOT NULL DEFAULT 10
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS skill_offers (
      id TEXT PRIMARY KEY,
      mentor_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      level TEXT NOT NULL,
      duration INTEGER NOT NULL,
      credit_cost INTEGER NOT NULL,
      seed_ratings JSONB NOT NULL DEFAULT '[]'::jsonb
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS time_slots (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
      start_time TIMESTAMPTZ NOT NULL,
      end_time TIMESTAMPTZ NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
      slot_id TEXT NOT NULL REFERENCES time_slots(id) ON DELETE CASCADE,
      learner_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      mentor_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      skill_title TEXT NOT NULL,
      category TEXT NOT NULL,
      start_time TIMESTAMPTZ NOT NULL,
      end_time TIMESTAMPTZ NOT NULL,
      duration INTEGER NOT NULL,
      credit_cost INTEGER NOT NULL,
      status TEXT NOT NULL,
      rating INTEGER NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      cancelled_at TIMESTAMPTZ NULL,
      completed_at TIMESTAMPTZ NULL,
      refund_amount INTEGER NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      description TEXT NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS app_meta (
      id TEXT PRIMARY KEY DEFAULT 'singleton',
      next_booking_seq INTEGER NOT NULL DEFAULT 1010,
      next_txn_seq INTEGER NOT NULL DEFAULT 2015,
      next_offer_seq INTEGER NOT NULL DEFAULT 15,
      next_slot_seq INTEGER NOT NULL DEFAULT 200,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  schemaInitialized = true;
}

export async function replaceAllNeonState(databaseUrl: string, state: AppState): Promise<void> {
  await ensureNeonSchema(databaseUrl);
  const sql = neon(databaseUrl);

  await sql`DELETE FROM transactions`;
  await sql`DELETE FROM bookings`;
  await sql`DELETE FROM time_slots`;
  await sql`DELETE FROM skill_offers`;
  await sql`DELETE FROM members`;

  for (const m of state.members) {
    await sql`
      INSERT INTO members (id, name, role, bio, avatar_color, initials, starting_credits)
      VALUES (${m.id}, ${m.name}, ${m.role}, ${m.bio}, ${m.avatarColor}, ${m.initials}, ${m.startingCredits})
    `;
  }

  for (const o of state.offers) {
    await sql`
      INSERT INTO skill_offers (id, mentor_id, title, category, description, level, duration, credit_cost, seed_ratings)
      VALUES (${o.id}, ${o.mentorId}, ${o.title}, ${o.category}, ${o.description}, ${o.level}, ${o.duration}, ${o.creditCost}, ${JSON.stringify(o.seedRatings)}::jsonb)
    `;
    for (const s of o.slots) {
      await sql`
        INSERT INTO time_slots (id, offer_id, start_time, end_time)
        VALUES (${s.id}, ${o.id}, ${s.startTime}, ${s.endTime})
      `;
    }
  }

  for (const b of state.bookings) {
    await sql`
      INSERT INTO bookings (
        id, offer_id, slot_id, learner_id, mentor_id, skill_title, category,
        start_time, end_time, duration, credit_cost, status, rating,
        created_at, cancelled_at, completed_at, refund_amount
      )
      VALUES (
        ${b.id}, ${b.offerId}, ${b.slotId}, ${b.learnerId}, ${b.mentorId}, ${b.skillTitle}, ${b.category},
        ${b.startTime}, ${b.endTime}, ${b.duration}, ${b.creditCost}, ${b.status}, ${b.rating},
        ${b.createdAt}, ${b.cancelledAt ?? null}, ${b.completedAt ?? null}, ${b.refundAmount ?? null}
      )
    `;
  }

  for (const t of state.transactions) {
    await sql`
      INSERT INTO transactions (id, member_id, booking_id, type, amount, timestamp, description)
      VALUES (${t.id}, ${t.memberId}, ${t.bookingId}, ${t.type}, ${t.amount}, ${t.timestamp}, ${t.description})
    `;
  }

  await sql`
    INSERT INTO app_meta (id, next_booking_seq, next_txn_seq, next_offer_seq, next_slot_seq, updated_at)
    VALUES ('singleton', ${state.nextBookingSeq}, ${state.nextTxnSeq}, ${state.nextOfferSeq}, ${state.nextSlotSeq}, NOW())
    ON CONFLICT (id) DO UPDATE SET
      next_booking_seq = EXCLUDED.next_booking_seq,
      next_txn_seq = EXCLUDED.next_txn_seq,
      next_offer_seq = EXCLUDED.next_offer_seq,
      next_slot_seq = EXCLUDED.next_slot_seq,
      updated_at = NOW()
  `;
}

export async function loadOrSeedNeonState(
  databaseUrl: string,
  preferredActiveMemberId = 'mem-aarav'
): Promise<AppState> {
  await ensureNeonSchema(databaseUrl);
  const sql = neon(databaseUrl);

  const memberRows = await sql`SELECT * FROM members ORDER BY id ASC`;
  if (memberRows.length === 0) {
    const seed = createSeedState();
    await replaceAllNeonState(databaseUrl, seed);
    return { ...seed, activeMemberId: preferredActiveMemberId };
  }

  const [offerRows, slotRows, bookingRows, txnRows, metaRows] = await Promise.all([
    sql`SELECT * FROM skill_offers`,
    sql`SELECT * FROM time_slots ORDER BY start_time ASC`,
    sql`SELECT * FROM bookings ORDER BY created_at DESC`,
    sql`SELECT * FROM transactions ORDER BY timestamp ASC`,
    sql`SELECT * FROM app_meta WHERE id = 'singleton'`,
  ]);

  const slotsByOffer = new Map<string, TimeSlot[]>();
  for (const sr of slotRows) {
    const offerId = String(sr.offer_id);
    const list = slotsByOffer.get(offerId) ?? [];
    list.push({
      id: String(sr.id),
      startTime: new Date(String(sr.start_time)).toISOString(),
      endTime: new Date(String(sr.end_time)).toISOString(),
    });
    slotsByOffer.set(offerId, list);
  }

  const members: Member[] = memberRows.map((m) => ({
    id: String(m.id),
    name: String(m.name),
    role: String(m.role),
    bio: String(m.bio),
    avatarColor: String(m.avatar_color),
    initials: String(m.initials),
    startingCredits: Number(m.starting_credits),
  }));

  const offers: SkillOffer[] = offerRows.map((o) => ({
    id: String(o.id),
    mentorId: String(o.mentor_id),
    title: String(o.title),
    category: String(o.category) as Category,
    description: String(o.description),
    level: String(o.level) as Level,
    duration: Number(o.duration) as DurationMinutes,
    creditCost: Number(o.credit_cost),
    slots: slotsByOffer.get(String(o.id)) ?? [],
    seedRatings: Array.isArray(o.seed_ratings) ? (o.seed_ratings as number[]) : [],
  }));

  const bookings: Booking[] = bookingRows.map((b) => ({
    id: String(b.id),
    offerId: String(b.offer_id),
    slotId: String(b.slot_id),
    learnerId: String(b.learner_id),
    mentorId: String(b.mentor_id),
    skillTitle: String(b.skill_title),
    category: String(b.category) as Category,
    startTime: new Date(String(b.start_time)).toISOString(),
    endTime: new Date(String(b.end_time)).toISOString(),
    duration: Number(b.duration) as DurationMinutes,
    creditCost: Number(b.credit_cost),
    status: String(b.status) as Booking['status'],
    rating: b.rating === null || b.rating === undefined ? null : Number(b.rating),
    createdAt: new Date(String(b.created_at)).toISOString(),
    cancelledAt: b.cancelled_at ? new Date(String(b.cancelled_at)).toISOString() : undefined,
    completedAt: b.completed_at ? new Date(String(b.completed_at)).toISOString() : undefined,
    refundAmount:
      b.refund_amount === null || b.refund_amount === undefined
        ? undefined
        : Number(b.refund_amount),
  }));

  const transactions: Transaction[] = txnRows.map((t) => ({
    id: String(t.id),
    memberId: String(t.member_id),
    bookingId: String(t.booking_id),
    type: String(t.type) as Transaction['type'],
    amount: Number(t.amount),
    timestamp: new Date(String(t.timestamp)).toISOString(),
    description: String(t.description),
  }));

  const meta = metaRows[0];
  const validActive = members.some((m) => m.id === preferredActiveMemberId)
    ? preferredActiveMemberId
    : members[0].id;

  return {
    version: 1,
    activeMemberId: validActive,
    members,
    offers,
    bookings,
    transactions,
    nextBookingSeq: meta ? Number(meta.next_booking_seq) : 1010 + bookings.length,
    nextTxnSeq: meta ? Number(meta.next_txn_seq) : 2015 + transactions.length,
    nextOfferSeq: meta ? Number(meta.next_offer_seq) : 15 + offers.length,
    nextSlotSeq: meta ? Number(meta.next_slot_seq) : 250,
  };
}

async function updateMeta(databaseUrl: string, state: AppState): Promise<void> {
  const sql = neon(databaseUrl);
  await sql`
    INSERT INTO app_meta (id, next_booking_seq, next_txn_seq, next_offer_seq, next_slot_seq, updated_at)
    VALUES ('singleton', ${state.nextBookingSeq}, ${state.nextTxnSeq}, ${state.nextOfferSeq}, ${state.nextSlotSeq}, NOW())
    ON CONFLICT (id) DO UPDATE SET
      next_booking_seq = EXCLUDED.next_booking_seq,
      next_txn_seq = EXCLUDED.next_txn_seq,
      next_offer_seq = EXCLUDED.next_offer_seq,
      next_slot_seq = EXCLUDED.next_slot_seq,
      updated_at = NOW()
  `;
}

export async function executeNeonAction(
  databaseUrl: string,
  payload: NeonActionPayload
): Promise<
  | { ok: true; state: AppState; data: unknown; message: string }
  | { ok: false; error: string }
> {
  if (payload.type === 'reset') {
    const fresh = createSeedState();
    if (payload.activeMemberId) {
      fresh.activeMemberId = payload.activeMemberId;
    }
    await replaceAllNeonState(databaseUrl, fresh);
    return {
      ok: true,
      state: fresh,
      data: null,
      message: 'Neon database restored to initial demo state.',
    };
  }

  const current = await loadOrSeedNeonState(databaseUrl);
  const sql = neon(databaseUrl);

  if (payload.type === 'book') {
    const res = bookSession(current, payload);
    if (!res.ok) return { ok: false, error: res.error };
    const { booking, transaction } = res.data;

    await sql`
      INSERT INTO bookings (
        id, offer_id, slot_id, learner_id, mentor_id, skill_title, category,
        start_time, end_time, duration, credit_cost, status, rating, created_at
      )
      VALUES (
        ${booking.id}, ${booking.offerId}, ${booking.slotId}, ${booking.learnerId}, ${booking.mentorId},
        ${booking.skillTitle}, ${booking.category}, ${booking.startTime}, ${booking.endTime},
        ${booking.duration}, ${booking.creditCost}, ${booking.status}, ${booking.rating}, ${booking.createdAt}
      )
    `;
    await sql`
      INSERT INTO transactions (id, member_id, booking_id, type, amount, timestamp, description)
      VALUES (${transaction.id}, ${transaction.memberId}, ${transaction.bookingId}, ${transaction.type}, ${transaction.amount}, ${transaction.timestamp}, ${transaction.description})
    `;
    await updateMeta(databaseUrl, res.state);
    return { ok: true, state: res.state, data: res.data, message: res.message };
  }

  if (payload.type === 'cancel') {
    const res = cancelSession(current, payload);
    if (!res.ok) return { ok: false, error: res.error };
    const { booking, transaction } = res.data;

    await sql`
      UPDATE bookings
      SET status = ${booking.status}, cancelled_at = ${booking.cancelledAt ?? null}, refund_amount = ${booking.refundAmount ?? null}
      WHERE id = ${booking.id}
    `;
    await sql`
      INSERT INTO transactions (id, member_id, booking_id, type, amount, timestamp, description)
      VALUES (${transaction.id}, ${transaction.memberId}, ${transaction.bookingId}, ${transaction.type}, ${transaction.amount}, ${transaction.timestamp}, ${transaction.description})
    `;
    await updateMeta(databaseUrl, res.state);
    return { ok: true, state: res.state, data: res.data, message: res.message };
  }

  if (payload.type === 'complete') {
    const res = completeSession(current, payload);
    if (!res.ok) return { ok: false, error: res.error };
    const { booking, transaction } = res.data;

    await sql`
      UPDATE bookings
      SET status = ${booking.status}, completed_at = ${booking.completedAt ?? null}
      WHERE id = ${booking.id}
    `;
    await sql`
      INSERT INTO transactions (id, member_id, booking_id, type, amount, timestamp, description)
      VALUES (${transaction.id}, ${transaction.memberId}, ${transaction.bookingId}, ${transaction.type}, ${transaction.amount}, ${transaction.timestamp}, ${transaction.description})
    `;
    await updateMeta(databaseUrl, res.state);
    return { ok: true, state: res.state, data: res.data, message: res.message };
  }

  if (payload.type === 'rate') {
    const res = submitRating(current, payload);
    if (!res.ok) return { ok: false, error: res.error };
    const { booking } = res.data;

    await sql`UPDATE bookings SET rating = ${booking.rating} WHERE id = ${booking.id}`;
    return { ok: true, state: res.state, data: res.data, message: res.message };
  }

  if (payload.type === 'create_offer') {
    const res = createSkillOffer(current, payload);
    if (!res.ok) return { ok: false, error: res.error };
    const { offer } = res.data;

    await sql`
      INSERT INTO skill_offers (id, mentor_id, title, category, description, level, duration, credit_cost, seed_ratings)
      VALUES (${offer.id}, ${offer.mentorId}, ${offer.title}, ${offer.category}, ${offer.description}, ${offer.level}, ${offer.duration}, ${offer.creditCost}, '[]'::jsonb)
    `;
    for (const s of offer.slots) {
      await sql`
        INSERT INTO time_slots (id, offer_id, start_time, end_time)
        VALUES (${s.id}, ${offer.id}, ${s.startTime}, ${s.endTime})
      `;
    }
    await updateMeta(databaseUrl, res.state);
    return { ok: true, state: res.state, data: res.data, message: res.message };
  }

  return { ok: false, error: 'Unsupported database action.' };
}
