# SkillSwap — Peer Skill Exchange & Time-Credit Platform

> "Teach one hour. Learn one hour. Keep every credit honest."

A responsive peer-to-peer skill exchange and time-credit web application built with React, TypeScript, Vite, and Tailwind CSS.

## Implemented Features

1. **Demo Member Switcher (No Sign-In Required)**: Switch seamlessly between 5 fictional demo members (**Aarav**, **Ananya**, **Kabir**, **Meera**, **Rohan**) with independent Credit Wallets, skill offers, bookings, session histories, ratings, and transaction ledgers persisted in `localStorage`.
2. **Overview Dashboard**: Live credit summary, learning/teaching stats, visual ledger breakdown chart, upcoming sessions, recent activity feed, top mentors leaderboard, and category-based offer recommendations.
3. **Skill Marketplace**: 14 peer skill offers across all 8 categories and 3 levels, with combined title/mentor search, category & level filters, sorting by rating/cost/slots, **Fully Booked** enforcement, self-booking prevention, and offer detail modals.
4. **Credit Wallet**: 10 starting credits per member, live reconciled balance (`Starting + Sum(Ledger)`), Booking/Refund/Earning transaction ledger, type filters, and CSV export.
5. **Session Booking**: Guided 4-step booking flow with pre-confirmation balance review and centralized validation blocking insufficient credits, occupied slots, past slots, >3 active bookings, overlapping time windows, and self-booking.
6. **My Sessions**: Upcoming, Completed, and Cancelled views; cancellation enforcing the exact 2-hour rule (`>=2h` = 100% refund, `<2h` = `floor(cost * 0.5)`), slot release on cancel, and 1-time 1–5 star rating on Completed sessions.
7. **Mentor Desk**: Validated skill offer creation form, chronological incoming bookings table, and post-start-time session completion that credits the mentor's wallet.
8. **Reset Demo Data & Persistent Roll Badge**: Confirmation-gated reset restoring initial state, plus fixed `ROLL NO: 2601040052` badge visible across desktop and mobile.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Database & API**: Neon Serverless PostgreSQL (`@neondatabase/serverless`) via `/api/state` and `/api/action` (plus optional Supabase support & automatic `localStorage` fallback)
- **State Engine**: Centralized pure TypeScript ledger & validation engine (`src/domain/engine.ts`)
- **Testing**: Vitest + React Testing Library (`src/test/skillswap.test.tsx`)

## Connecting Your Neon PostgreSQL Database

1. Create a free project & database at [neon.tech](https://neon.tech) and copy your pooled/direct connection string (`postgresql://...`).
2. Copy `.env.example` to `.env` and set `DATABASE_URL`:
   ```env
   DATABASE_URL=postgresql://user:password@your-neon-host.neon.tech/neondb?sslmode=require
   ```
3. *(Optional)* Run `npm run db:init` (or let SkillSwap auto-create the tables from [`database/neon-schema.sql`](database/neon-schema.sql) and seed the 5 demo members & 14 offers on first request to `/api/state`).
4. When deploying to your individual Vercel project, add `DATABASE_URL` in your Vercel Project Settings → Environment Variables.

## Local Development & Verification

```bash
npm install
npm test
npm run build
npm run dev
```

## Known Limitations

- Uses browser `localStorage` for demo persistence; data is local to the current browser/device and does not sync across separate browsers or devices.
# Problem-solving-python
