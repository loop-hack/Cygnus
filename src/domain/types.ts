export type ID = string;
export type Timestamp = number; // Unix epoch in milliseconds
export type Weight = 0 | 1 | 2 | 3 | 4 | 5;

export type GoalType = 'primary' | 'supporting';
export interface Goal {
  id: ID;
  title: string;
  type: GoalType;
  priority: number; // 1 = highest
  active: boolean;
  targetDate?: string; // YYYY-MM-DD
  createdAt: Timestamp;
}

export interface Subject {
  id: ID;
  title: string;
  category: string;
  active: boolean;
  createdAt: Timestamp;
}

export interface Mapping {
  id: ID;
  subjectId: ID;
  goalId: ID;
  weight: Weight;
}

export type ProjectStatus = 'active' | 'paused' | 'completed' | 'archived';
export interface Project {
  id: ID;
  title: string;
  goalId: ID;
  status: ProjectStatus;
  priority: number;
  definitionOfDone: string;
  createdAt: Timestamp;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'deferred';
export type DailyPriority = 'must_do' | 'optional' | null;
export interface Task {
  id: ID;
  projectId: ID;
  subjectId: ID;
  title: string;
  status: TaskStatus;
  dailyPriority: DailyPriority;
  dueAt?: Timestamp;
  definitionOfDone: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type SessionStatus = 'running' | 'paused' | 'completed' | 'abandoned';
export type SessionType =
  | 'coding'
  | 'reading'
  | 'problem_solving'
  | 'revision'
  | 'research'
  | 'project';
export interface Session {
  id: ID;
  taskId?: ID;
  subjectId: ID;
  projectId?: ID;
  sessionType: SessionType;
  status: SessionStatus;
  startedAt: Timestamp;
  lastResumedAt: Timestamp;
  pausedAt?: Timestamp;
  endedAt?: Timestamp;
  accumulatedSeconds: number;
  note?: string;
}

export type EvidenceKind =
  | 'explanation'
  | 'problem'
  | 'commit'
  | 'test'
  | 'demo'
  | 'url';
export interface Evidence {
  id: ID;
  taskId?: ID;
  sessionId?: ID;
  kind: EvidenceKind;
  note: string;
  url?: string;
  createdAt: Timestamp;
}

export type ResourceKind = 'book' | 'course' | 'paper' | 'module' | 'problem_set';
export interface Resource {
  id: ID;
  subjectId: ID;
  title: string;
  kind: ResourceKind;
  totalUnits: number;
  completedUnits: number;
  masteredUnits: number;
  createdAt: Timestamp;
}

export interface Reward {
  id: ID;
  title: string;
  cost: number; // Virtual maker dollars or XP threshold
  category: string;
  unlocked: boolean;
  createdAt: Timestamp;
}

export interface LedgerEntry {
  id: ID;
  delta: number; // Positive = earned, negative = spent
  reason: string;
  rewardId?: ID;
  sessionId?: ID;
  createdAt: Timestamp;
}

export type IdeaStatus = 'inbox' | 'deferred' | 'promoted' | 'rejected';
export interface Idea {
  id: ID;
  title: string;
  category: string;
  capturedAt: Timestamp;
  status: IdeaStatus;
  notes?: string;
}


export type Importance = 1 | 2 | 3 | 4 | 5;

export interface EndGoal {
  id: ID;
  title: string;
  createdAt: Timestamp;
}

export interface TaskCategory {
  id: ID;
  name: string;
  kind?: 'general' | 'project';
  createdAt: Timestamp;
}

export interface CatalogTask {
  id: ID;
  categoryId: ID;
  name: string;
  importance: Importance;
  endGoalId?: ID;
  subjectId?: ID;
  projectId?: ID;
  tags: string[];
  createdAt: Timestamp;
}

export interface TodayCheckpoint {
  id: ID;
  text: string;
  done: boolean;
}

export interface TodayEntry {
  id: ID;
  date: string; // YYYY-MM-DD
  categoryId: ID;
  catalogTaskId: ID;
  subjectId?: ID;
  projectId?: ID;
  checkpoints: TodayCheckpoint[];
  createdAt: Timestamp;
}