-- SkillSwap Neon Serverless PostgreSQL Schema
-- Automatically applied on first connection, or run manually in the Neon SQL Editor.

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  avatar_color TEXT NOT NULL,
  initials TEXT NOT NULL,
  starting_credits INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS skill_offers (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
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

CREATE TABLE IF NOT EXISTS time_slots (
  id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL REFERENCES skill_offers(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL
);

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
  duration INTEGER NOT NULL CHECK (duration IN (30, 60)),
  credit_cost INTEGER NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
  status TEXT NOT NULL CHECK (status IN ('Booked', 'Completed', 'Cancelled')),
  rating INTEGER NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  refund_amount INTEGER NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Booking', 'Refund', 'Earning')),
  amount INTEGER NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  id TEXT PRIMARY KEY DEFAULT 'singleton',
  next_booking_seq INTEGER NOT NULL DEFAULT 1010,
  next_txn_seq INTEGER NOT NULL DEFAULT 2015,
  next_offer_seq INTEGER NOT NULL DEFAULT 15,
  next_slot_seq INTEGER NOT NULL DEFAULT 200,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_time_slots_offer_id ON time_slots(offer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_learner_id ON bookings(learner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_mentor_id ON bookings(mentor_id);
CREATE INDEX IF NOT EXISTS idx_transactions_member_id ON transactions(member_id);
