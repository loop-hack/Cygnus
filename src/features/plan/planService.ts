import { db } from '../../db/schema';
import type {
  DailyPriority,
  GoalType,
  ID,
  ProjectStatus,
  TaskStatus,
  Weight,
} from '../../domain/types';

export function parseWeight(value: number): Weight {
  if (!Number.isInteger(value) || value < 0 || value > 5) {
    throw new Error('Weight must be an integer between 0 and 5.');
  }
  return value as Weight;
}

export async function createGoal(input: {
  title: string;
  type: GoalType;
  targetDate?: string;
}): Promise<ID> {
  const title = input.title.trim();
  if (!title) throw new Error('Goal title is required.');

  const id = crypto.randomUUID();
  await db.goals.add({
    id,
    title,
    type: input.type,
    priority: input.type === 'primary' ? 1 : 2,
    active: true,
    targetDate: input.targetDate || undefined,
    createdAt: Date.now(),
  });
  return id;
}

export async function updateGoal(
  id: ID,
  updates: { title: string; type: GoalType; targetDate?: string }
): Promise<void> {
  const title = updates.title.trim();
  if (!title) throw new Error('Goal title is required.');

  await db.goals.update(id, {
    title,
    type: updates.type,
    priority: updates.type === 'primary' ? 1 : 2,
    targetDate: updates.targetDate || undefined,
  });
}

export async function setGoalActive(id: ID, active: boolean): Promise<void> {
  await db.goals.update(id, { active });
}

export async function createSubject(input: {
  title: string;
  category: string;
}): Promise<ID> {
  const title = input.title.trim();
  const category = input.category.trim() || 'General';
  if (!title) throw new Error('Subject title is required.');

  const id = crypto.randomUUID();
  await db.subjects.add({
    id,
    title,
    category,
    active: true,
    createdAt: Date.now(),
  });
  return id;
}

export async function updateSubject(
  id: ID,
  updates: { title: string; category: string }
): Promise<void> {
  const title = updates.title.trim();
  const category = updates.category.trim() || 'General';
  if (!title) throw new Error('Subject title is required.');

  await db.subjects.update(id, { title, category });
}

export async function setSubjectActive(id: ID, active: boolean): Promise<void> {
  await db.subjects.update(id, { active });
}

export async function setMappingWeight(
  subjectId: ID,
  goalId: ID,
  rawWeight: number
): Promise<void> {
  const weight = parseWeight(rawWeight);
  const existing = await db.mappings
    .where('[subjectId+goalId]')
    .equals([subjectId, goalId])
    .first();

  if (existing) {
    await db.mappings.update(existing.id, { weight });
  } else {
    await db.mappings.add({
      id: crypto.randomUUID(),
      subjectId,
      goalId,
      weight,
    });
  }
}

export async function createProject(input: {
  title: string;
  goalId: ID;
  definitionOfDone: string;
}): Promise<ID> {
  const title = input.title.trim();
  const definitionOfDone = input.definitionOfDone.trim();
  if (!title) throw new Error('Project title is required.');
  if (!input.goalId) throw new Error('Please link this project to a goal.');
  if (!definitionOfDone) throw new Error('Definition of Done is required.');

  const id = crypto.randomUUID();
  await db.projects.add({
    id,
    title,
    goalId: input.goalId,
    status: 'active',
    priority: 1,
    definitionOfDone,
    createdAt: Date.now(),
  });
  return id;
}

export async function updateProject(
  id: ID,
  updates: {
    title: string;
    goalId: ID;
    definitionOfDone: string;
    status: ProjectStatus;
  }
): Promise<void> {
  const title = updates.title.trim();
  const definitionOfDone = updates.definitionOfDone.trim();
  if (!title) throw new Error('Project title is required.');
  if (!definitionOfDone) throw new Error('Definition of Done is required.');

  await db.projects.update(id, {
    title,
    goalId: updates.goalId,
    definitionOfDone,
    status: updates.status,
  });
}

export async function setProjectStatus(
  id: ID,
  status: ProjectStatus
): Promise<void> {
  await db.projects.update(id, { status });
}

export async function createTask(input: {
  title: string;
  projectId: ID;
  subjectId: ID;
  definitionOfDone: string;
  dailyPriority: DailyPriority;
}): Promise<ID> {
  const title = input.title.trim();
  const definitionOfDone = input.definitionOfDone.trim();
  if (!title) throw new Error('Task title is required.');
  if (!input.projectId) throw new Error('Please select a project.');
  if (!input.subjectId) throw new Error('Please select a subject.');
  if (!definitionOfDone) throw new Error('Definition of Done is required.');

  const now = Date.now();
  const id = crypto.randomUUID();
  await db.tasks.add({
    id,
    projectId: input.projectId,
    subjectId: input.subjectId,
    title,
    status: 'todo',
    dailyPriority: input.dailyPriority,
    definitionOfDone,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateTask(
  id: ID,
  updates: {
    title: string;
    projectId: ID;
    subjectId: ID;
    definitionOfDone: string;
    dailyPriority: DailyPriority;
    status: TaskStatus;
  }
): Promise<void> {
  const title = updates.title.trim();
  const definitionOfDone = updates.definitionOfDone.trim();
  if (!title) throw new Error('Task title is required.');
  if (!definitionOfDone) throw new Error('Definition of Done is required.');

  await db.tasks.update(id, {
    title,
    projectId: updates.projectId,
    subjectId: updates.subjectId,
    definitionOfDone,
    dailyPriority: updates.dailyPriority,
    status: updates.status,
    updatedAt: Date.now(),
  });
}

export async function setTaskStatus(id: ID, status: TaskStatus): Promise<void> {
  await db.tasks.update(id, { status, updatedAt: Date.now() });
}

export async function deleteSubject(id: ID): Promise<void> {
  await db.transaction(
    'rw',
    [db.subjects, db.mappings, db.catalogTasks, db.todayEntries],
    async () => {
      await db.mappings.where('subjectId').equals(id).delete();

      const linkedCatalogTasks = await db.catalogTasks
        .where('subjectId')
        .equals(id)
        .toArray();
      if (linkedCatalogTasks.length > 0) {
        await Promise.all(
          linkedCatalogTasks.map((t) =>
            db.catalogTasks.update(t.id, { subjectId: undefined })
          )
        );
      }

      const linkedTodayEntries = await db.todayEntries
        .where('subjectId')
        .equals(id)
        .toArray();
      if (linkedTodayEntries.length > 0) {
        await Promise.all(
          linkedTodayEntries.map((e) =>
            db.todayEntries.update(e.id, { subjectId: undefined })
          )
        );
      }

      await db.subjects.delete(id);
    }
  );
}