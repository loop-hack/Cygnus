import type { Evidence, LedgerEntry, Session } from './types';

export const DAILY_XP_CAP = 200;
export const XP_PER_DOLLAR = 100;

export function calculateSessionXp(input: {
  accumulatedSeconds: number;
  hasEvidence: boolean;
  earnedTodayXp: number;
}): { focusXp: number; evidenceBonusXp: number; awardedXp: number } {
  if (input.accumulatedSeconds < 60) {
    return { focusXp: 0, evidenceBonusXp: 0, awardedXp: 0 };
  }

  const focusXp = Math.max(5, Math.round((input.accumulatedSeconds / 1500) * 25));
  const evidenceBonusXp = input.hasEvidence ? 15 : 0;
  const rawTotal = focusXp + evidenceBonusXp;

  const remainingCap = Math.max(0, DAILY_XP_CAP - input.earnedTodayXp);
  const awardedXp = Math.min(rawTotal, remainingCap);

  return { focusXp, evidenceBonusXp, awardedXp };
}

export function calculateWalletBalance(ledger: LedgerEntry[]): {
  xpBalance: number;
  virtualDollars: number;
} {
  const xpBalance = ledger.reduce((sum, entry) => sum + entry.delta, 0);
  const virtualDollars = Math.max(0, Number((xpBalance / XP_PER_DOLLAR).toFixed(2)));
  return { xpBalance, virtualDollars };
}

export function calculateEvidenceStreak(
  sessions: Session[],
  evidence: Evidence[],
  now: number = Date.now()
): number {
  const evidenceSessionIds = new Set(
    evidence.map((e) => e.sessionId).filter((id): id is string => Boolean(id))
  );

  const dayKey = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };

  const qualifyingDays = new Set<string>();
  for (const s of sessions) {
    if (
      s.status === 'completed' &&
      s.accumulatedSeconds >= 60 &&
      evidenceSessionIds.has(s.id)
    ) {
      qualifyingDays.add(dayKey(s.endedAt ?? s.startedAt));
    }
  }

  if (qualifyingDays.size === 0) return 0;

  let streak = 0;
  let cursor = new Date(now);
  // Allow streak to stay alive if today has no session yet but yesterday did
  if (!qualifyingDays.has(dayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (qualifyingDays.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}