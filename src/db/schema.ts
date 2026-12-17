import Dexie, { type EntityTable } from 'dexie';
import type {
  CatalogTask,
  EndGoal,
  Evidence,
  Goal,
  Idea,
  LedgerEntry,
  Mapping,
  Project,
  Resource,
  Reward,
  Session,
  Subject,
  Task,
  TaskCategory,
  TodayEntry,
} from '../domain/types';

class MomentumDatabase extends Dexie {
  goals!: EntityTable<Goal, 'id'>;
  subjects!: EntityTable<Subject, 'id'>;
  mappings!: EntityTable<Mapping, 'id'>;
  projects!: EntityTable<Project, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  evidence!: EntityTable<Evidence, 'id'>;
  resources!: EntityTable<Resource, 'id'>;
  rewards!: EntityTable<Reward, 'id'>;
  ledger!: EntityTable<LedgerEntry, 'id'>;
  ideas!: EntityTable<Idea, 'id'>;
  taskCategories!: EntityTable<TaskCategory, 'id'>;
  endGoals!: EntityTable<EndGoal, 'id'>;
  catalogTasks!: EntityTable<CatalogTask, 'id'>;
  todayEntries!: EntityTable<TodayEntry, 'id'>;

  constructor() {
    super('cygnus_db');

    this.version(1).stores({
      goals: 'id, type, priority',
      subjects: 'id, category',
      mappings: 'id, subjectId, goalId, [subjectId+goalId]',
      projects: 'id, goalId, status, priority',
      tasks: 'id, projectId, subjectId, status, dueAt',
      sessions: 'id, taskId, subjectId, projectId, status, startedAt',
      evidence: 'id, taskId, sessionId, createdAt',
      resources: 'id, subjectId, kind',
      rewards: 'id, category',
      ledger: 'id, rewardId, createdAt',
      ideas: 'id, status, capturedAt',
    });

    this.version(2).stores({
      ledger: 'id, rewardId, sessionId, createdAt',
    });

    this.version(3).stores({
      taskCategories: 'id, name, createdAt',
      endGoals: 'id, title, createdAt',
      catalogTasks: 'id, categoryId, endGoalId, importance, createdAt',
      todayEntries: 'id, date, categoryId, catalogTaskId, createdAt',
    });

    this.version(4).stores({
      catalogTasks:
        'id, categoryId, endGoalId, subjectId, projectId, importance, createdAt',
      todayEntries:
        'id, date, categoryId, catalogTaskId, subjectId, projectId, createdAt',
    });

  }
}

export const db = new MomentumDatabase();