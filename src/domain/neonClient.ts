import { AppState } from './types';

export type NeonClientAction =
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

export async function fetchNeonState(activeMemberId: string): Promise<
  | { configured: false }
  | { configured: true; ok: true; state: AppState }
  | { configured: true; ok: false; error: string }
> {
  try {
    if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
      return { configured: false };
    }
    const resp = await window.fetch(
      `/api/state?activeMemberId=${encodeURIComponent(activeMemberId)}`,
      { headers: { Accept: 'application/json' } }
    );
    const contentType = resp.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { configured: false };
    }
    const data = (await resp.json()) as {
      ok?: boolean;
      configured?: boolean;
      state?: AppState;
      error?: string;
    };
    if (!data.configured) {
      return { configured: false };
    }
    if (!resp.ok || !data.ok || !data.state) {
      return { configured: true, ok: false, error: data.error ?? 'Neon database error' };
    }
    return { configured: true, ok: true, state: data.state };
  } catch {
    return { configured: false };
  }
}

export async function postNeonAction(
  payload: NeonClientAction
): Promise<{ ok: true; state: AppState } | { ok: false; error: string }> {
  try {
    const resp = await window.fetch('/api/action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      state?: AppState;
      error?: string;
    };
    if (!resp.ok || !data.ok || !data.state) {
      return { ok: false, error: data.error ?? 'Failed to persist action to Neon' };
    }
    return { ok: true, state: data.state };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error syncing with Neon',
    };
  }
}
