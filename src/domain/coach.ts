import { calculateEvidenceStats, calculateGoalAllocation } from './analytics';
import type { Evidence, Goal, Mapping, Project, Session, Task } from './types';

export interface CoachInsight {
  id: string;
  severity: 'ok' | 'warning';
  title: string;
  message: string;
  action: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function evaluateCoachRules(
  input: {
    projects: Project[];
    tasks: Task[];
    sessions: Session[];
    evidence: Evidence[];
    goals: Goal[];
    mappings: Mapping[];
  },
  now: number = Date.now()
): CoachInsight[] {
  const insights: CoachInsight[] = [];

  const activeProjects = input.projects.filter((p) => p.status === 'active');
  if (activeProjects.length > 2) {
    insights.push({
      id: 'too-many-projects',
      severity: 'warning',
      title: 'Too many active projects',
      message: `You have ${activeProjects.length} active projects (recommended limit: 2).`,
      action: 'Pause or archive extra projects in Plan before starting another.',
    });
  }

  const evStats = calculateEvidenceStats(input.tasks, input.evidence);
  if (evStats.completedTasks >= 3 && evStats.ratePercent < 50) {
    insights.push({
      id: 'low-evidence',
      severity: 'warning',
      title: 'Low evidence rate',
      message: `Only ${evStats.tasksWithEvidence} of ${evStats.completedTasks} completed tasks have proof (${evStats.ratePercent}%).`,
      action: 'Attach a commit, explanation, or solved problem before marking tasks done.',
    });
  }

  const alloc = calculateGoalAllocation(
    input.sessions,
    input.goals,
    input.mappings
  );
  if (alloc.totalSeconds >= 1800 && alloc.explorationPercent > 15) {
    insights.push({
      id: 'exploration-drift',
      severity: 'warning',
      title: 'Exploration drift',
      message: `Exploration used ${alloc.explorationPercent}% of your focus time (cap: 15%).`,
      action: 'Capture new interests in the Idea Inbox or consciously adjust your goal weights.',
    });
  }

  const staleTasks = input.tasks.filter(
    (t) =>
      (t.status === 'todo' || t.status === 'in_progress') &&
      now - t.updatedAt > SEVEN_DAYS_MS
  );
  if (staleTasks.length > 0) {
    insights.push({
      id: 'stale-tasks',
      severity: 'warning',
      title: 'Tasks going stale',
      message: `${staleTasks.length} open task(s) have been untouched for over 7 days.`,
      action: 'Delete, defer, split into a 25-min step, or recommit to each.',
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'all-healthy',
      severity: 'ok',
      title: 'Execution guardrails look healthy',
      message: 'Active projects, exploration share, and task freshness are within your limits.',
      action: 'Pick one Must-do task and start your next focused block.',
    });
  }

  return insights;
}