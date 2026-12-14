export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDateTimeFull(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeRange(startIso: string, endIso: string): string {
  return `${formatTimeShort(startIso)} – ${formatTimeShort(endIso)}`;
}

export function formatCredits(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const unit = abs === 1 ? 'credit' : 'credits';
  if (showSign) {
    const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';
    return `${sign}${abs} ${unit}`;
  }
  return `${amount} ${unit}`;
}

export function formatRelativeTimeFromNow(iso: string, now: number = Date.now()): string {
  const diffMs = new Date(iso).getTime() - now;
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  if (absMins < 1) return 'just now';
  if (absMins < 60) {
    return diffMs >= 0 ? `in ${absMins}m` : `${absMins}m ago`;
  }
  const absHours = Math.round(absMins / 60);
  if (absHours < 24) {
    return diffMs >= 0 ? `in ${absHours}h` : `${absHours}h ago`;
  }
  const absDays = Math.round(absHours / 24);
  return diffMs >= 0 ? `in ${absDays}d` : `${absDays}d ago`;
}
