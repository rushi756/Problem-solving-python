export const CATEGORIES = [
  'Programming',
  'Design',
  'Business',
  'Marketing',
  'Communication',
  'Academics',
  'Music',
  'Productivity',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type Level = (typeof LEVELS)[number];

export const DURATIONS = [30, 60] as const;
export type DurationMinutes = (typeof DURATIONS)[number];

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';
export type TransactionType = 'Booking' | 'Refund' | 'Earning';

export interface Member {
  id: string;
  name: string;
  role: string;
  bio: string;
  avatarColor: string;
  initials: string;
  startingCredits: number;
}

export interface TimeSlot {
  id: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  title: string;
  category: Category;
  description: string;
  level: Level;
  duration: DurationMinutes;
  creditCost: number; // integer 1..5
  slots: TimeSlot[];
  seedRatings: number[]; // baseline ratings from prior sessions
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  skillTitle: string;
  category: Category;
  startTime: string;
  endTime: string;
  duration: DurationMinutes;
  creditCost: number;
  status: BookingStatus;
  rating: number | null;
  createdAt: string;
  cancelledAt?: string;
  completedAt?: string;
  refundAmount?: number;
}

export interface Transaction {
  id: string;
  memberId: string;
  bookingId: string;
  type: TransactionType;
  amount: number; // negative for Booking, positive for Refund/Earning
  timestamp: string;
  description: string;
}

export interface LedgerEntry extends Transaction {
  balanceAfter: number;
  relatedSkill: string;
}

export interface AppState {
  version: number;
  activeMemberId: string;
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  transactions: Transaction[];
  nextBookingSeq: number;
  nextTxnSeq: number;
  nextOfferSeq: number;
  nextSlotSeq: number;
}

export type ActionResult<T = unknown> =
  | { ok: true; state: AppState; data: T; message: string }
  | { ok: false; state: AppState; error: string };
