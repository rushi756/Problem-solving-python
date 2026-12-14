import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, Star } from 'lucide-react';
import { ToastMessage } from '../context/SkillSwapContext';
import { BookingStatus, Category, Level, Member } from '../domain/types';

export const AvatarBadge: React.FC<{
  member: Member;
  size?: 'sm' | 'md' | 'lg';
}> = ({ member, size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
        ? 'h-11 w-11 text-sm'
        : 'h-9 w-9 text-xs';

  return (
    <div
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight text-[#4B1518] ring-2 ring-[#C85558]/20`}
      style={{ backgroundColor: member.avatarColor }}
      aria-hidden="true"
    >
      {member.initials}
    </div>
  );
};

export const AnimatedNumber: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (display === value) return;
    const start = display;
    const diff = value - start;
    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, display]);

  return <span className={`font-mono-num ${className}`}>{display}</span>;
};

export const CategoryPill: React.FC<{ category: Category }> = ({ category }) => {
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium"
      style={{
        backgroundColor: 'var(--accent-violet-dim)',
        color: 'var(--accent-violet)',
        border: '1px solid rgba(51, 92, 103, 0.25)',
      }}
    >
      {category}
    </span>
  );
};

export const LevelPill: React.FC<{ level: Level }> = ({ level }) => {
  const styles: Record<Level, string> = {
    Beginner: 'bg-emerald-600/12 text-emerald-800 border-emerald-600/25',
    Intermediate: 'bg-[#335C67]/12 text-[#274852] border-[#335C67]/25',
    Advanced: 'bg-amber-600/14 text-amber-800 border-amber-600/25',
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles[level]}`}>
      {level}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const styles: Record<BookingStatus, string> = {
    Booked: 'bg-[#335C67]/12 text-[#274852] border-[#335C67]/30',
    Completed: 'bg-[#C85558]/15 text-[#8F2B2E] border-[#C85558]/35',
    Cancelled: 'bg-[#9E2A2B]/14 text-[#7D1D1E] border-[#9E2A2B]/30',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      <span
        className={`mr-1.5 h-1.5 w-1.5 rounded-full ${
          status === 'Booked'
            ? 'bg-[#335C67]'
            : status === 'Completed'
              ? 'bg-[#C85558]'
              : 'bg-[#9E2A2B]'
        }`}
      />
      {status}
    </span>
  );
};

export const StarRatingDisplay: React.FC<{ rating: number; count?: number }> = ({
  rating,
  count,
}) => {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      <span className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
        {rating > 0 ? rating.toFixed(1) : 'New'}
      </span>
      {typeof count === 'number' && count > 0 && (
        <span style={{ color: 'var(--text-muted)' }}>({count})</span>
      )}
    </span>
  );
};

export const RollNumberBadge: React.FC = () => {
  return (
    <div
      className="fixed bottom-3 right-3 z-50 pointer-events-auto select-all rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-wider shadow-lg backdrop-blur-md"
      style={{
        backgroundColor: 'rgba(255, 245, 245, 0.95)',
        border: '1px solid rgba(200, 85, 88, 0.45)',
        color: '#4B1518',
        boxShadow: '0 8px 24px rgba(158, 42, 43, 0.16)',
      }}
      data-testid="roll-number-badge"
    >
      <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#C85558]" />
      <span className="font-mono-num">ROLL NO: 2601040052</span>
    </div>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C85558]" />
          ) : toast.kind === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#335C67]" />
          );

        const borderColor =
          toast.kind === 'success'
            ? 'rgba(200, 85, 88, 0.45)'
            : toast.kind === 'error'
              ? 'rgba(185, 28, 28, 0.45)'
              : 'rgba(51, 92, 103, 0.35)';

        return (
          <div
            key={toast.id}
            className="ss-card flex items-start gap-2.5 rounded-xl p-3.5 text-sm shadow-2xl animate-view-enter"
            style={{ borderColor }}
            role="status"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-md p-1 opacity-60 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => {
  return (
    <div className="ss-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: 'var(--accent-violet-dim)',
          color: 'var(--accent-violet)',
        }}
      >
        {icon}
      </div>
      <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
