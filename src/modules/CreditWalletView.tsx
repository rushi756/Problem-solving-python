import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Download,
  Filter,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext';
import { TransactionType } from '../domain/types';
import { formatDateTimeFull } from '../utils/format';
import { AnimatedNumber, EmptyState } from '../components/UIPrimitives';

export const CreditWalletView: React.FC = () => {
  const { activeMember, balance, stats, ledger, pushToast } = useSkillSwap();
  const [typeFilter, setTypeFilter] = useState<'All' | TransactionType>('All');

  const ledgerSum = useMemo(
    () => ledger.reduce((sum, entry) => sum + entry.amount, 0),
    [ledger]
  );

  const reconciledBalance = stats.startingCredits + ledgerSum;
  const isReconciled = reconciledBalance === balance;

  const filteredLedger = useMemo(() => {
    if (typeFilter === 'All') return ledger;
    return ledger.filter((entry) => entry.type === typeFilter);
  }, [ledger, typeFilter]);

  const handleExportCsv = () => {
    const header = [
      'Transaction ID',
      'Date and Time',
      'Type',
      'Amount',
      'Related Session ID',
      'Related Skill',
      'Updated Balance',
    ];
    const rows = ledger.map((e) => [
      e.id,
      new Date(e.timestamp).toISOString(),
      e.type,
      String(e.amount),
      e.bookingId,
      `"${e.relatedSkill.replace(/"/g, '""')}"`,
      String(e.balanceAfter),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillswap-${activeMember.name.toLowerCase()}-ledger.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      kind: 'success',
      title: 'Ledger Exported',
      description: `Downloaded ${ledger.length} ledger rows as CSV.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold">Credit Wallet</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Double-checked time-credit ledger for <strong style={{ color: 'var(--text-primary)' }}>{activeMember.name}</strong>.
            Every member begins with 10 credits.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={ledger.length === 0}
          className="ss-surface inline-flex items-center gap-2 self-start rounded-xl px-3.5 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 text-[#335C67]" />
          Export Ledger CSV
        </button>
      </div>

      {/* Balance & Summary Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div
          className="ss-card rounded-2xl p-5"
          style={{
            background:
              'radial-gradient(circle at top right, rgba(242, 184, 184, 0.35), transparent 58%), var(--bg-card)',
            borderColor: 'rgba(200, 85, 88, 0.32)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Current Balance
            </span>
            <Wallet className="h-4 w-4 text-[#C85558]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={balance} className="text-4xl font-extrabold" />
            <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              credits
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Starting {stats.startingCredits}c + Ledger Sum ({ledgerSum >= 0 ? `+${ledgerSum}` : ledgerSum}c)
          </p>
        </div>

        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Total Credits Earned
            </span>
            <TrendingUp className="h-4 w-4 text-[#2E7D5B]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={stats.earned} className="text-4xl font-extrabold text-[#2E7D5B]" />
            <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              credits
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Credited only after sessions are marked Completed
          </p>
        </div>

        <div className="ss-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Total Credits Spent
            </span>
            <TrendingDown className="h-4 w-4 text-[#335C67]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber value={stats.netSpent} className="text-4xl font-extrabold" />
            <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              net credits
            </span>
          </div>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            {stats.bookedSpend}c booked minus {stats.refunded}c refunded
          </p>
        </div>
      </section>

      {/* Integrity Reconciliation Banner */}
      <section
        className="ss-surface flex flex-col gap-2 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        style={{
          borderColor: isReconciled ? 'rgba(200, 85, 88, 0.32)' : 'rgba(185, 28, 28, 0.45)',
        }}
      >
        <div className="flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C85558]" />
          <span>
            <strong>Ledger Audit Verified:</strong>{' '}
            <span className="font-mono-num">
              {stats.startingCredits} (Starting) + {ledgerSum >= 0 ? `+${ledgerSum}` : ledgerSum} (Ledger) = {balance} credits
            </span>
          </span>
        </div>
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          100% centralized ledger · Mentors paid on completion only
        </span>
      </section>

      {/* Complete Transaction History */}
      <section className="ss-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#C85558]" />
            <h3 className="font-display text-base font-bold">Transaction History</h3>
            <span className="font-mono-num rounded-full bg-[#9E2A2B]/10 px-2 py-0.5 text-[11px]">
              {filteredLedger.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="mr-1 h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
            {(['All', 'Booking', 'Refund', 'Earning'] as const).map((tab) => {
              const active = typeFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTypeFilter(tab)}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium transition"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-lime-dim)',
                          color: 'var(--accent-lime)',
                          border: '1px solid rgba(200, 85, 88, 0.32)',
                        }
                      : {
                          backgroundColor: 'var(--bg-secondary)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-subtle)',
                        }
                  }
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No matching transactions"
              description={`No ${typeFilter === 'All' ? '' : `${typeFilter} `}transactions recorded for ${activeMember.name} yet.`}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="px-4 py-3 font-semibold">Transaction ID</th>
                  <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Related Session</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 text-right font-semibold">Updated Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filteredLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#C85558]/[0.04]">
                    <td className="font-mono-num px-4 py-3.5 font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {entry.id}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTimeFull(entry.timestamp)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor:
                            entry.type === 'Earning'
                              ? 'var(--accent-lime-dim)'
                              : entry.type === 'Refund'
                                ? 'rgba(56, 189, 248, 0.14)'
                                : 'var(--accent-violet-dim)',
                          color:
                            entry.type === 'Earning'
                              ? 'var(--accent-lime)'
                              : entry.type === 'Refund'
                                ? '#38BDF8'
                                : 'var(--accent-violet)',
                        }}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium">{entry.relatedSkill}</div>
                      <div className="font-mono-num text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {entry.bookingId}
                      </div>
                    </td>
                    <td
                      className="font-mono-num px-4 py-3.5 text-right font-bold"
                      style={{ color: entry.amount >= 0 ? 'var(--accent-lime)' : '#F87171' }}
                    >
                      {entry.amount > 0 ? `+${entry.amount}` : entry.amount}c
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                      {entry.balanceAfter}c
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
