import {
  canUseAi,
  getAiQuotaState,
  getInstallId,
  recordAiUse,
  syncAiQuotaExhausted,
} from './aiQuota';

export interface CoachSnapshot {
  totalFocusMinutes7d: number;
  sessionsCount7d: number;
  streakDays: number;
  completedCheckpointsToday: number;
  totalCheckpointsToday: number;
  topSubjects: { title: string; minutes: number }[];
  pendingHighImportanceTasks: string[];
}

export interface CoachResponse {
  source: 'ai' | 'rules';
  summary: string;
  observations: string[];
  nextActions: string[];
  quotaExceeded?: boolean;
  resetAt?: number | null;
}

interface ServerQuota {
  limit?: number;
  remaining?: number;
  resetAt?: number | null;
}

const WORKER_URL = import.meta.env.VITE_AI_WORKER_URL as string | undefined;

function readQuotaResetAt(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null;
  const resetAt = (data as { resetAt?: unknown }).resetAt;
  return typeof resetAt === 'number' && Number.isFinite(resetAt)
    ? resetAt
    : null;
}

function applySuccessQuota(data: unknown): void {
  const rec =
    data && typeof data === 'object'
      ? (data as { quota?: ServerQuota })
      : undefined;
  if (
    rec?.quota &&
    typeof rec.quota.remaining === 'number' &&
    rec.quota.remaining <= 0
  ) {
    syncAiQuotaExhausted(
      typeof rec.quota.resetAt === 'number' ? rec.quota.resetAt : null
    );
    return;
  }
  recordAiUse();
}

async function handleQuotaExceededResponse(
  res: Response
): Promise<number | null | undefined> {
  if (res.status !== 429) return undefined;
  try {
    const errData = (await res.json()) as {
      code?: unknown;
      resetAt?: unknown;
    };
    if (errData.code === 'QUOTA_EXCEEDED') {
      const resetAt = readQuotaResetAt(errData);
      syncAiQuotaExhausted(resetAt);
      return resetAt;
    }
  } catch {
    // Non-JSON or burst rate limit 429; do not lock out the weekly quota
  }
  return undefined;
}

function buildRulesBasedCoach(snapshot: CoachSnapshot): CoachResponse {
  const observations: string[] = [];
  const nextActions: string[] = [];

  const avgDailyMins = Math.round(snapshot.totalFocusMinutes7d / 7);

  if (snapshot.sessionsCount7d === 0) {
    observations.push('No focus sessions logged in the last 7 days.');
    nextActions.push('Start a single 25-minute focus session from Today to break the inertia.');
  } else {
    observations.push(
      `Logged ${snapshot.totalFocusMinutes7d} min across ${snapshot.sessionsCount7d} sessions (~${avgDailyMins} min/day).`
    );
  }

  if (snapshot.streakDays > 0) {
    observations.push(`Current evidence streak is ${snapshot.streakDays} day(s).`);
  } else {
    nextActions.push('Log one piece of evidence after your next session to start a streak.');
  }

  if (snapshot.totalCheckpointsToday > 0) {
    const pct = Math.round(
      (snapshot.completedCheckpointsToday / snapshot.totalCheckpointsToday) * 100
    );
    observations.push(
      `Today's checkpoints: ${snapshot.completedCheckpointsToday}/${snapshot.totalCheckpointsToday} done (${pct}%).`
    );
    if (pct < 50) {
      nextActions.push('Trim today down to 1–2 essential checkpoints and finish those first.');
    }
  } else {
    nextActions.push('Add at least one task with 2–3 checkpoints in Today.');
  }

  if (snapshot.pendingHighImportanceTasks.length > 0) {
    nextActions.push(
      `High-importance task waiting in Plan: "${snapshot.pendingHighImportanceTasks[0]}".`
    );
  }

  const summary =
    snapshot.totalFocusMinutes7d >= 300
      ? 'Solid weekly momentum. Protect your consistency and close out high-priority tasks.'
      : 'Light focus volume this week. Keep sessions short and concrete to rebuild rhythm.';

  return {
    source: 'rules',
    summary,
    observations,
    nextActions,
  };
}

export async function getCoachFeedback(
  snapshot: CoachSnapshot
): Promise<CoachResponse> {
  if (!WORKER_URL) {
    return buildRulesBasedCoach(snapshot);
  }

  if (!canUseAi()) {
    return {
      ...buildRulesBasedCoach(snapshot),
      quotaExceeded: true,
      resetAt: getAiQuotaState().resetAt,
    };
  }

  try {
    const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/coach`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cygnus-Install-Id': getInstallId(),
      },
      body: JSON.stringify(snapshot),
    });

    if (!res.ok) {
      const quotaResetAt = await handleQuotaExceededResponse(res);
      if (quotaResetAt !== undefined) {
        return {
          ...buildRulesBasedCoach(snapshot),
          quotaExceeded: true,
          resetAt: quotaResetAt,
        };
      }
      return buildRulesBasedCoach(snapshot);
    }

    const data = (await res.json()) as Partial<CoachResponse>;
    if (!data.summary || !Array.isArray(data.nextActions)) {
      return buildRulesBasedCoach(snapshot);
    }

    applySuccessQuota(data);

    return {
      source: 'ai',
      summary: data.summary,
      observations: Array.isArray(data.observations) ? data.observations : [],
      nextActions: data.nextActions,
    };
  } catch {
    return buildRulesBasedCoach(snapshot);
  }
}

export async function suggestCheckpoints(
  taskName: string,
  categoryName?: string
): Promise<string[]> {
  const fallback = [
    `Review notes and scope for ${taskName}`,
    `Complete core practice / build block for ${taskName}`,
    `Verify output and log a quick summary`,
  ];

  if (!WORKER_URL || !canUseAi()) return fallback;

  try {
    const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/checkpoints`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cygnus-Install-Id': getInstallId(),
      },
      body: JSON.stringify({ taskName, categoryName }),
    });

    if (!res.ok) {
      await handleQuotaExceededResponse(res);
      return fallback;
    }

    const data = (await res.json()) as { checkpoints?: unknown };
    if (
      Array.isArray(data.checkpoints) &&
      data.checkpoints.every((c) => typeof c === 'string') &&
      data.checkpoints.length > 0
    ) {
      applySuccessQuota(data);
      return data.checkpoints.slice(0, 4);
    }
    return fallback;
  } catch {
    return fallback;
  }
}