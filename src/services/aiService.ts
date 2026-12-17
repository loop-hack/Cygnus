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
}

const WORKER_URL = import.meta.env.VITE_AI_WORKER_URL as string | undefined;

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

  try {
    const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    });

    if (!res.ok) {
      return buildRulesBasedCoach(snapshot);
    }

    const data = (await res.json()) as Partial<CoachResponse>;
    if (!data.summary || !Array.isArray(data.nextActions)) {
      return buildRulesBasedCoach(snapshot);
    }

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

  if (!WORKER_URL) return fallback;

  try {
    const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/checkpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskName, categoryName }),
    });

    if (!res.ok) return fallback;

    const data = (await res.json()) as { checkpoints?: unknown };
    if (
      Array.isArray(data.checkpoints) &&
      data.checkpoints.every((c) => typeof c === 'string') &&
      data.checkpoints.length > 0
    ) {
      return data.checkpoints.slice(0, 4);
    }
    return fallback;
  } catch {
    return fallback;
  }
}