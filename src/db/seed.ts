import { db } from './schema';
import type { Mapping, Subject, Weight } from '../domain/types';

let seedPromise: Promise<void> | null = null;

export function seedStarterData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingGoals = await db.goals.count();
  if (existingGoals > 0) {
    return;
  }

  const now = Date.now();
  const primaryGoalId = crypto.randomUUID();
  const supportingGoalId = crypto.randomUUID();

  const subjectSpecs: Array<{
    title: string;
    category: string;
    primaryWeight: Weight;
    supportingWeight: Weight;
  }> = [
    { title: 'Python', category: 'Programming', primaryWeight: 5, supportingWeight: 4 },
    { title: 'Data Structures & Algorithms', category: 'CS Core', primaryWeight: 3, supportingWeight: 5 },
    { title: 'Linear Algebra', category: 'Math', primaryWeight: 5, supportingWeight: 1 },
    { title: 'ML Foundations', category: 'AI & ML', primaryWeight: 5, supportingWeight: 2 },
    { title: 'Linux & Git', category: 'Systems', primaryWeight: 2, supportingWeight: 5 },
  ];

  const subjects: Subject[] = [];
  const mappings: Mapping[] = [];

  for (const spec of subjectSpecs) {
    const subjectId = crypto.randomUUID();
    subjects.push({
      id: subjectId,
      title: spec.title,
      category: spec.category,
      active: true,
      createdAt: now,
    });
    mappings.push(
      {
        id: crypto.randomUUID(),
        subjectId,
        goalId: primaryGoalId,
        weight: spec.primaryWeight,
      },
      {
        id: crypto.randomUUID(),
        subjectId,
        goalId: supportingGoalId,
        weight: spec.supportingWeight,
      }
    );
  }

  const projectId = crypto.randomUUID();
  const linuxSubjectId = subjects[4].id;

  await db.transaction(
    'rw',
    [db.goals, db.subjects, db.mappings, db.projects, db.tasks, db.rewards],
    async () => {
      // Re-check inside transaction for strict atomicity
      if ((await db.goals.count()) > 0) return;

      await db.goals.bulkAdd([
        {
          id: primaryGoalId,
          title: 'AI engineering & research foundations',
          type: 'primary',
          priority: 1,
          active: true,
          createdAt: now,
        },
        {
          id: supportingGoalId,
          title: 'Software engineering & systems foundations',
          type: 'supporting',
          priority: 2,
          active: true,
          createdAt: now,
        },
      ]);

      await db.subjects.bulkAdd(subjects);
      await db.mappings.bulkAdd(mappings);

      await db.projects.add({
        id: projectId,
        title: 'Cygnus v0.1',
        goalId: supportingGoalId,
        status: 'active',
        priority: 1,
        definitionOfDone:
          'Installable PWA on Android and Linux with working timer, evidence, analytics, and JSON backup.',
        createdAt: now,
      });

      await db.tasks.bulkAdd([
        {
          id: crypto.randomUUID(),
          projectId,
          subjectId: linuxSubjectId,
          title: 'Build Goals, Subjects & Weight Mapping CRUD',
          status: 'in_progress',
          dailyPriority: 'must_do',
          definitionOfDone: 'Create, edit, and deactivate goals/subjects; persist 0–5 weights across refresh.',
          createdAt: now,
          updatedAt: now,
        },
      ]);

      await db.rewards.add({
        id: crypto.randomUUID(),
        title: 'Desk setup upgrade / hardware fund',
        cost: 10,
        category: 'Desk Setup',
        unlocked: false,
        createdAt: now,
      });
    }
  );
}