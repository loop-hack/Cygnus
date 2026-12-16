import { describe, expect, it } from 'vitest';
import { evaluateCoachRules } from './coach';
import type { Project, Task } from './types';

describe('rules-based coach', () => {
  it('flags active project overload and stale tasks', () => {
    const now = 100 * 86_400_000;
    const projects: Project[] = [
      { id: 'p1', title: 'P1', goalId: 'g1', status: 'active', priority: 1, definitionOfDone: 'd', createdAt: now },
      { id: 'p2', title: 'P2', goalId: 'g1', status: 'active', priority: 2, definitionOfDone: 'd', createdAt: now },
      { id: 'p3', title: 'P3', goalId: 'g1', status: 'active', priority: 3, definitionOfDone: 'd', createdAt: now },
    ];
    const tasks: Task[] = [
      {
        id: 't1',
        projectId: 'p1',
        subjectId: 's1',
        title: 'Old task',
        status: 'todo',
        dailyPriority: null,
        definitionOfDone: 'done',
        createdAt: now - 10 * 86_400_000,
        updatedAt: now - 10 * 86_400_000,
      },
    ];

    const insights = evaluateCoachRules(
      { projects, tasks, sessions: [], evidence: [], goals: [], mappings: [] },
      now
    );

    expect(insights.some((i) => i.id === 'too-many-projects')).toBe(true);
    expect(insights.some((i) => i.id === 'stale-tasks')).toBe(true);
  });

  it('returns healthy insight when guardrails are respected', () => {
    const insights = evaluateCoachRules({
      projects: [],
      tasks: [],
      sessions: [],
      evidence: [],
      goals: [],
      mappings: [],
    });

    expect(insights).toHaveLength(1);
    expect(insights[0].id).toBe('all-healthy');
  });
});