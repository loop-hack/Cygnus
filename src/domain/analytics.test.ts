import { describe, expect, it } from 'vitest';
import {
  calculateEvidenceStats,
  calculateGoalAllocation,
  safePercent,
} from './analytics';
import type { Goal, Mapping, Session, Task } from './types';

describe('analytics calculations', () => {
  it('splits weighted subject hours across active goals and isolates exploration', () => {
    const goals: Goal[] = [
      { id: 'g1', title: 'AI', type: 'primary', priority: 1, active: true, createdAt: 1 },
      { id: 'g2', title: 'SWE', type: 'supporting', priority: 2, active: true, createdAt: 1 },
    ];
    const mappings: Mapping[] = [
      { id: 'm1', subjectId: 'python', goalId: 'g1', weight: 5 },
      { id: 'm2', subjectId: 'python', goalId: 'g2', weight: 3 },
    ];
    const sessions: Session[] = [
      {
        id: 's1',
        subjectId: 'python',
        sessionType: 'coding',
        status: 'completed',
        startedAt: 1,
        lastResumedAt: 1,
        accumulatedSeconds: 8 * 3600,
      },
      {
        id: 's2',
        subjectId: 'neuroscience',
        sessionType: 'reading',
        status: 'completed',
        startedAt: 2,
        lastResumedAt: 2,
        accumulatedSeconds: 2 * 3600,
      },
    ];

    const res = calculateGoalAllocation(sessions, goals, mappings);
    expect(res.totalSeconds).toBe(10 * 3600);
    expect(res.explorationSeconds).toBe(2 * 3600);
    expect(res.explorationPercent).toBe(20);
    expect(res.byGoal.find((g) => g.goalId === 'g1')?.seconds).toBe(5 * 3600);
    expect(res.byGoal.find((g) => g.goalId === 'g2')?.seconds).toBe(3 * 3600);
  });

  it('handles zero totals safely without NaN', () => {
    expect(safePercent(0, 0)).toBe(0);
    const stats = calculateEvidenceStats([] as Task[], []);
    expect(stats.ratePercent).toBe(0);
  });
});