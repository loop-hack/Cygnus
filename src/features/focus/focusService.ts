import { db } from '../../db/schema';
import {
  applyAbandon,
  applyFinish,
  applyPause,
  applyResume,
  createRunningSession,
} from '../../domain/timer';
import type { EvidenceKind, ID, SessionType } from '../../domain/types';
import { calculateSessionXp } from '../../domain/rewards';


export async function startFocusSession(input: {
  subjectId: ID;
  projectId?: ID;
  taskId?: ID;
  sessionType: SessionType;
}): Promise<ID> {
  const existing = await db.sessions
    .where('status')
    .anyOf(['running', 'paused'])
    .first();

  if (existing) {
    throw new Error('Finish or abandon the current session before starting a new one.');
  }

  const session = createRunningSession(input);
  await db.transaction('rw', [db.sessions, db.tasks], async () => {
    await db.sessions.add(session);
    if (input.taskId) {
      const task = await db.tasks.get(input.taskId);
      if (task && task.status === 'todo') {
        await db.tasks.update(task.id, {
          status: 'in_progress',
          updatedAt: Date.now(),
        });
      }
    }
  });

  return session.id;
}

export async function pauseFocusSession(sessionId: ID): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Session not found.');
  const updated = applyPause(session);
  await db.sessions.put(updated);
}

export async function resumeFocusSession(sessionId: ID): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Session not found.');
  const updated = applyResume(session);
  await db.sessions.put(updated);
}

export async function finishFocusSession(
  sessionId: ID,
  input: {
    note?: string;
    evidenceKind?: EvidenceKind;
    evidenceNote?: string;
    evidenceUrl?: string;
    markTaskDone?: boolean;
  }
): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Session not found.');

  const now = Date.now();
  const completed = applyFinish(session, now, input.note);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  await db.transaction(
    'rw',
    [db.sessions, db.evidence, db.tasks, db.ledger],
    async () => {
      await db.sessions.put(completed);

      const hasEvidence =
        Boolean(input.evidenceNote?.trim()) || Boolean(input.evidenceUrl?.trim());

      if (hasEvidence && input.evidenceKind) {
        await db.evidence.add({
          id: crypto.randomUUID(),
          sessionId: completed.id,
          taskId: completed.taskId,
          kind: input.evidenceKind,
          note: input.evidenceNote?.trim() || 'Attached link',
          url: input.evidenceUrl?.trim() || undefined,
          createdAt: now,
        });
      }

      if (input.markTaskDone && completed.taskId) {
        await db.tasks.update(completed.taskId, {
          status: 'done',
          updatedAt: now,
        });
      }

      const todayEntries = await db.ledger
        .where('createdAt')
        .aboveOrEqual(startOfDay.getTime())
        .toArray();
      const earnedTodayXp = todayEntries
        .filter((e) => e.delta > 0)
        .reduce((sum, e) => sum + e.delta, 0);

      const { awardedXp } = calculateSessionXp({
        accumulatedSeconds: completed.accumulatedSeconds,
        hasEvidence: Boolean(hasEvidence && input.evidenceKind),
        earnedTodayXp,
      });

      if (awardedXp > 0) {
        await db.ledger.add({
          id: crypto.randomUUID(),
          delta: awardedXp,
          reason: hasEvidence
            ? 'Focus session + evidence bonus'
            : 'Focus session completed',
          sessionId: completed.id,
          createdAt: now,
        });
      }

    }
  );
}

export async function abandonFocusSession(sessionId: ID): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Session not found.');
  const abandoned = applyAbandon(session);
  await db.sessions.put(abandoned);
}


export async function updateCompletedSession(
  sessionId: ID,
  updates: { subjectId: ID; durationMinutes: number; note?: string }
): Promise<void> {
  const safeSeconds = Math.max(0, Math.round(updates.durationMinutes * 60));
  await db.sessions.update(sessionId, {
    subjectId: updates.subjectId,
    accumulatedSeconds: safeSeconds,
    note: updates.note?.trim() || undefined,
  });
}

export async function deleteCompletedSession(sessionId: ID): Promise<void> {
  await db.transaction('rw', [db.sessions, db.evidence, db.ledger], async () => {
    const linkedEntries = await db.ledger
      .where('sessionId')
      .equals(sessionId)
      .toArray();

    for (const entry of linkedEntries) {
      if (entry.delta > 0) {
        await db.ledger.add({
          id: crypto.randomUUID(),
          delta: -entry.delta,
          reason: 'Reversed: deleted session',
          createdAt: Date.now(),
        });
      }
    }

    await db.evidence.where('sessionId').equals(sessionId).delete();
    await db.sessions.delete(sessionId);
  });
}