import type { Evidence, Goal, Mapping, Session, Subject, Task } from './types';

export interface GoalAllocationResult {
  totalSeconds: number;
  explorationSeconds: number;
  explorationPercent: number;
  byGoal: Array<{ goalId: string; title: string; seconds: number }>;
}

export function safePercent(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) return 0;
  return Math.min(100, Math.round((numerator / denominator) * 100));
}

export function calculateGoalAllocation(
  sessions: Session[],
  goals: Goal[],
  mappings: Mapping[]
): GoalAllocationResult {
  const activeGoals = goals.filter((g) => g.active);
  const activeGoalIds = new Set(activeGoals.map((g) => g.id));
  const goalSeconds = new Map<string, number>();
  for (const g of activeGoals) {
    goalSeconds.set(g.id, 0);
  }

  let totalSeconds = 0;
  let explorationSeconds = 0;

  for (const session of sessions) {
    if (session.status !== 'completed' || session.accumulatedSeconds <= 0) {
      continue;
    }
    totalSeconds += session.accumulatedSeconds;

    const subjectMappings = mappings.filter(
      (m) =>
        m.subjectId === session.subjectId &&
        m.weight > 0 &&
        activeGoalIds.has(m.goalId)
    );

    const weightSum = subjectMappings.reduce((sum, m) => sum + m.weight, 0);

    if (weightSum === 0) {
      explorationSeconds += session.accumulatedSeconds;
      continue;
    }

    for (const m of subjectMappings) {
      const share = (session.accumulatedSeconds * m.weight) / weightSum;
      goalSeconds.set(m.goalId, (goalSeconds.get(m.goalId) ?? 0) + share);
    }
  }

  return {
    totalSeconds,
    explorationSeconds,
    explorationPercent: safePercent(explorationSeconds, totalSeconds),
    byGoal: activeGoals.map((g) => ({
      goalId: g.id,
      title: g.title,
      seconds: Math.round(goalSeconds.get(g.id) ?? 0),
    })),
  };
}

export function calculateSubjectTotals(
  sessions: Session[],
  subjects: Subject[]
): Array<{ subjectId: string; title: string; seconds: number }> {
  const totals = new Map<string, number>();

  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    totals.set(s.subjectId, (totals.get(s.subjectId) ?? 0) + s.accumulatedSeconds);
  }

  return Array.from(totals.entries())
    .map(([subjectId, seconds]) => ({
      subjectId,
      title: subjects.find((sub) => sub.id === subjectId)?.title ?? 'Unknown',
      seconds,
    }))
    .sort((a, b) => b.seconds - a.seconds);
}

export function calculateEvidenceStats(
  tasks: Task[],
  evidence: Evidence[]
): { completedTasks: number; tasksWithEvidence: number; ratePercent: number } {
  const completed = tasks.filter((t) => t.status === 'done');
  const taskIdsWithEvidence = new Set(
    evidence.map((e) => e.taskId).filter((id): id is string => Boolean(id))
  );
  const tasksWithEvidence = completed.filter((t) =>
    taskIdsWithEvidence.has(t.id)
  ).length;

  return {
    completedTasks: completed.length,
    tasksWithEvidence,
    ratePercent: safePercent(tasksWithEvidence, completed.length),
  };
}

export function formatMinutesOrHours(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = (seconds / 3600).toFixed(1);
  return `${hrs}h`;
}