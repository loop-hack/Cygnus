import { useRef, useState, type ChangeEvent } from 'react';
import { db } from '../../db/schema';
import {
  formatQuotaReset,
  getAiQuotaState,
} from '../../services/aiQuota';
import {
  getCoachFeedback,
  type CoachResponse,
  type CoachSnapshot,
} from '../../services/aiService';
import { exportJsonFile } from '../../services/exportJson';

interface CoachBackupTabProps {
  streak: number;
}

function toLocalDateKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CoachBackupTab({ streak }: CoachBackupTabProps) {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<CoachResponse | null>(null);
  const [quota, setQuota] = useState(() => getAiQuotaState());
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleRunCoach() {
    setLoading(true);
    try {
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
      const todayKey = toLocalDateKey(now);

      const [sessions, subjects, catalogTasks, todayEntries] = await Promise.all([
        db.sessions.toArray(),
        db.subjects.toArray(),
        db.catalogTasks.toArray(),
        db.todayEntries.toArray(),
      ]);

      const completedSessions7d = sessions.filter((s) => {
        const ts = s.endedAt ?? s.startedAt;
        return (
          s.status === 'completed' &&
          s.accumulatedSeconds >= 60 &&
          ts >= sevenDaysAgo
        );
      });

      const subjectSeconds = new Map<string, number>();
      let totalFocusSeconds7d = 0;

      for (const s of completedSessions7d) {
        totalFocusSeconds7d += s.accumulatedSeconds;
        if (s.subjectId) {
          subjectSeconds.set(
            s.subjectId,
            (subjectSeconds.get(s.subjectId) ?? 0) + s.accumulatedSeconds
          );
        }
      }

      const subjectTitleMap = new Map(
        subjects.map((s) => [s.id, s.title || 'Untitled'])
      );

      const topSubjects = Array.from(subjectSeconds.entries())
        .map(([id, seconds]) => ({
          title: subjectTitleMap.get(id) ?? 'General',
          minutes: Math.round(seconds / 60),
        }))
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, 3);

      let completedCheckpointsToday = 0;
      let totalCheckpointsToday = 0;

      for (const entry of todayEntries) {
        if (entry.date !== todayKey) continue;
        totalCheckpointsToday += entry.checkpoints.length;
        completedCheckpointsToday += entry.checkpoints.filter(
          (cp) => cp.done
        ).length;
      }

      const pendingHighImportanceTasks = catalogTasks
        .filter((t) => t.importance >= 4)
        .map((t) => t.name)
        .slice(0, 3);

      const snapshot: CoachSnapshot = {
        totalFocusMinutes7d: Math.round(totalFocusSeconds7d / 60),
        sessionsCount7d: completedSessions7d.length,
        streakDays: streak,
        completedCheckpointsToday,
        totalCheckpointsToday,
        topSubjects,
        pendingHighImportanceTasks,
      };

      const result = await getCoachFeedback(snapshot);
      setFeedback(result);
    } finally {
      setQuota(getAiQuotaState());
      setLoading(false);
    }
  }

  async function handleExportJson() {
    setBackupStatus(null);
    try {
      const tables: Record<string, unknown[]> = {};
      for (const table of db.tables) {
        tables[table.name] = await table.toArray();
      }

      const payload = {
        app: 'cygnus',
        version: db.verno,
        exportedAt: new Date().toISOString(),
        tables,
      };

      const filename = `cygnus-backup-${toLocalDateKey(Date.now())}.json`;
      const result = await exportJsonFile(
        filename,
        JSON.stringify(payload, null, 2)
      );

      if (result === 'shared') {
        setBackupStatus('Backup ready — choose where to save or share.');
      } else if (result === 'downloaded') {
        setBackupStatus('Backup exported.');
      } else {
        setBackupStatus('Export canceled.');
      }
    } catch (err) {
      console.error('Export failed:', err);
      setBackupStatus('Failed to export backup.');
    }
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupStatus(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        tables?: Record<string, unknown[]>;
      };

      if (!parsed.tables || typeof parsed.tables !== 'object') {
        setBackupStatus('Invalid backup file format.');
        return;
      }

      await db.transaction('rw', db.tables, async () => {
        for (const table of db.tables) {
          const rows = parsed.tables?.[table.name];
          if (Array.isArray(rows)) {
            await table.clear();
            if (rows.length > 0) {
              await table.bulkPut(rows);
            }
          }
        }
      });

      setBackupStatus('Backup restored successfully.');
    } catch {
      setBackupStatus('Failed to import backup. Check the JSON file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  return (
    <div className="stack">
      <div className="card stack-sm">
        <div className="row-between">
          <div className="row-wrap" style={{ alignItems: 'center', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Focus Coach</h2>
            <span
              className="badge"
              style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.74rem' }}
            >
              AI left: {quota.remaining}/{quota.limit}
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={loading}
            onClick={handleRunCoach}
          >
            {loading ? 'Analyzing...' : 'Run Check-in'}
          </button>
        </div>

        {quota.remaining === 0 && (
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Weekly AI limit reached · {formatQuotaReset(quota.resetAt)}. Runs use the Offline Rules Coach until then.
          </p>
        )}

        {!feedback ? (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Reviews your last 7 days of focus sessions, streak, and today&apos;s checkpoints.
          </p>
        ) : (
          <div className="stack-sm">
            <div className="row-wrap">
              <span className="badge badge-primary">
                {feedback.source === 'ai' ? 'AI Coach' : 'Offline Rules Coach'}
              </span>
              {feedback.quotaExceeded && (
                <span className="badge">
                  {formatQuotaReset(feedback.resetAt ?? null)}
                </span>
              )}
            </div>
            <p style={{ margin: 0 }}>{feedback.summary}</p>

            {feedback.observations.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
                {feedback.observations.map((obs, idx) => (
                  <li key={idx}>{obs}</li>
                ))}
              </ul>
            )}

            {feedback.nextActions.length > 0 && (
              <div className="stack-sm" style={{ gap: '4px' }}>
                <strong style={{ fontSize: '0.88rem' }}>Next Actions</strong>
                <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                  {feedback.nextActions.map((act, idx) => (
                    <li key={idx}>{act}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>JSON Backup & Restore</h2>
        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          Export all local data (tasks, goals, sessions, rewards) or restore from a JSON file.
        </p>
        <div className="row-wrap">
          <button type="button" className="btn-primary" onClick={handleExportJson}>
            Export JSON
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportJson}
          />
        </div>
        {backupStatus && (
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            {backupStatus}
          </span>
        )}
      </div>
    </div>
  );
}