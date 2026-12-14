-- SkillSwap Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor before connecting your .env credentials.

CREATE TABLE IF NOT EXISTS public.members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  avatar_color TEXT NOT NULL,
  initials TEXT NOT NULL,
  starting_credits INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.skill_offers (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Programming',
      'Design',
      'Business',
      'Marketing',
      'Communication',
      'Academics',
      'Music',
      'Productivity'
    )
  ),
  description TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  duration INTEGER NOT NULL CHECK (duration IN (30, 60)),
  credit_cost INTEGER NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
  seed_ratings JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS public.time_slots (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES public.skill_offers(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES public.skill_offers(id) ON DELETE CASCADE,
  slot_id TEXT NOT NULL REFERENCES public.time_slots(id) ON DELETE CASCADE,
  learner_id TEXT NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  mentor_id TEXT NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  skill_title TEXT NOT NULL,
  category TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration INTEGER NOT NULL CHECK (duration IN (30, 60)),
  credit_cost INTEGER NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
  status TEXT NOT NULL CHECK (status IN ('Booked', 'Completed', 'Cancelled')),
  rating INTEGER NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  refund_amount INTEGER NULL
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  booking_id TEXT NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Booking', 'Refund', 'Earning')),
  amount INTEGER NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.app_meta (
  id TEXT PRIMARY KEY DEFAULT 'singleton',
  next_booking_seq INTEGER NOT NULL DEFAULT 1010,
  next_txn_seq INTEGER NOT NULL DEFAULT 2015,
  next_offer_seq INTEGER NOT NULL DEFAULT 15,
  next_slot_seq INTEGER NOT NULL DEFAULT 200,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common marketplace, session, and ledger queries
CREATE INDEX IF NOT EXISTS idx_time_slots_offer_id ON public.time_slots(offer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_learner_id ON public.bookings(learner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_mentor_id ON public.bookings(mentor_id);
CREATE INDEX IF NOT EXISTS idx_transactions_member_id ON public.transactions(member_id);

-- Demo-mode open access policies (no sign-in required per SkillSwap specification)
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_meta ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['members', 'skill_offers', 'time_slots', 'bookings', 'transactions', 'app_meta']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "demo_open_access_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "demo_open_access_%s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
      tbl,
      tbl
    );
  END LOOP;
END $$;
