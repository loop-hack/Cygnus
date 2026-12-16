import type { ID, Session, SessionType, Timestamp } from './types';

export function calculateElapsedSeconds(
  session: Session,
  now: Timestamp = Date.now()
): number {
  if (session.status !== 'running') {
    return session.accumulatedSeconds;
  }
  const activeSegmentSeconds = Math.max(
    0,
    Math.floor((now - session.lastResumedAt) / 1000)
  );
  return session.accumulatedSeconds + activeSegmentSeconds;
}

export function createRunningSession(
  input: {
    subjectId: ID;
    projectId?: ID;
    taskId?: ID;
    sessionType: SessionType;
  },
  now: Timestamp = Date.now()
): Session {
  if (!input.subjectId) {
    throw new Error('A focus session must be linked to a subject.');
  }

  return {
    id: crypto.randomUUID(),
    subjectId: input.subjectId,
    projectId: input.projectId || undefined,
    taskId: input.taskId || undefined,
    sessionType: input.sessionType,
    status: 'running',
    startedAt: now,
    lastResumedAt: now,
    accumulatedSeconds: 0,
  };
}

export function applyPause(
  session: Session,
  now: Timestamp = Date.now()
): Session {
  if (session.status !== 'running') {
    throw new Error('Only a running session can be paused.');
  }

  return {
    ...session,
    status: 'paused',
    accumulatedSeconds: calculateElapsedSeconds(session, now),
    pausedAt: now,
  };
}

export function applyResume(
  session: Session,
  now: Timestamp = Date.now()
): Session {
  if (session.status !== 'paused') {
    throw new Error('Only a paused session can be resumed.');
  }

  return {
    ...session,
    status: 'running',
    lastResumedAt: now,
    pausedAt: undefined,
  };
}

export function applyFinish(
  session: Session,
  now: Timestamp = Date.now(),
  note?: string
): Session {
  if (session.status !== 'running' && session.status !== 'paused') {
    throw new Error('Only a running or paused session can be finished.');
  }

  return {
    ...session,
    status: 'completed',
    accumulatedSeconds: calculateElapsedSeconds(session, now),
    endedAt: now,
    note: note?.trim() || undefined,
  };
}

export function applyAbandon(
  session: Session,
  now: Timestamp = Date.now()
): Session {
  if (session.status !== 'running' && session.status !== 'paused') {
    throw new Error('Only an active session can be abandoned.');
  }

  return {
    ...session,
    status: 'abandoned',
    accumulatedSeconds: calculateElapsedSeconds(session, now),
    endedAt: now,
  };
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}