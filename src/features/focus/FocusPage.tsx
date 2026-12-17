import { useLiveQuery } from 'dexie-react-hooks';
import { Pause, Play, Square, X, XCircle } from 'lucide-react';
import { db } from '../../db/schema';
import { calculateElapsedSeconds, formatDuration } from '../../domain/timer';
import type { EvidenceKind, Session, SessionType } from '../../domain/types';
import { PageHeader } from '../../components/PageHeader';
import {
  abandonFocusSession,
  deleteCompletedSession,
  finishFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  startFocusSession,
  updateCompletedSession,
} from './focusService';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const SESSION_TYPES: Array<{ value: SessionType; label: string }> = [
  { value: 'coding', label: 'Coding' },
  { value: 'problem_solving', label: 'Problem Solving' },
  { value: 'reading', label: 'Reading' },
  { value: 'research', label: 'Research' },
  { value: 'revision', label: 'Revision' },
  { value: 'project', label: 'Project Execution' },
];

const EVIDENCE_KINDS: Array<{ value: EvidenceKind; label: string }> = [
  { value: 'commit', label: 'Git commit' },
  { value: 'explanation', label: 'Written explanation' },
  { value: 'problem', label: 'Solved problem' },
  { value: 'test', label: 'Passing test' },
  { value: 'demo', label: 'Demo / screenshot' },
  { value: 'url', label: 'External URL' },
];

interface TodayFocusContext {
  todayEntryId: string;
  categoryName: string;
  taskName: string;
  checkpoint: string;
}

function inferSessionType(categoryName: string): SessionType {
  const lower = categoryName.toLowerCase();
  if (lower.includes('book') || lower.includes('read')) return 'reading';
  if (lower.includes('project')) return 'project';
  if (lower.includes('college') || lower.includes('gate') || lower.includes('dsa')) {
    return 'problem_solving';
  }
  if (lower.includes('research') || lower.includes('paper')) return 'research';
  if (lower.includes('rev')) return 'revision';
  return 'coding';
}

export function FocusPage() {
  const activeSession = useLiveQuery(
    () => db.sessions.where('status').anyOf(['running', 'paused']).first(),
    []
  );
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), []);
  const recentSessions = useLiveQuery(
    () =>
      db.sessions
        .where('status')
        .equals('completed')
        .reverse()
        .sortBy('startedAt'),
    []
  );
  const allEvidence = useLiveQuery(() => db.evidence.toArray(), []);

  const activeSubjects = subjects?.filter((s) => s.active) ?? [];
  const activeProjects = projects?.filter((p) => p.status === 'active') ?? [];

  const location = useLocation();
  const navigate = useNavigate();
  const autoStartedRef = useRef(false);
  const [todayContext, setTodayContext] = useState<TodayFocusContext | null>(
    () => (location.state as { fromToday?: TodayFocusContext } | null)?.fromToday ?? null
  );

  // Start form state
  const [subjectId, setSubjectId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>(() =>
    todayContext ? inferSessionType(todayContext.categoryName) : 'coding'
  );

  // Tick state (only used to trigger re-render; math uses timestamps)
  const [now, setNow] = useState(() => Date.now());

  // Finish / evidence form state
  const [finishing, setFinishing] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [showProofFields, setShowProofFields] = useState(false);
  const [sessionNote, setSessionNote] = useState(() => {
    if (!todayContext) return '';
    return todayContext.checkpoint === todayContext.taskName
      ? `${todayContext.categoryName}: ${todayContext.taskName}`
      : `${todayContext.taskName} — ${todayContext.checkpoint}`;
  });

  const [evidenceKind, setEvidenceKind] = useState<EvidenceKind>('explanation');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [markTaskDone, setMarkTaskDone] = useState(false);

  // Recent session edit / delete state
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editSubjectId, setEditSubjectId] = useState('');
  const [editMinutes, setEditMinutes] = useState('');
  const [editNote, setEditNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeSession?.status !== 'running') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession?.id, activeSession?.status]);

  useEffect(() => {
    if (!todayContext || autoStartedRef.current || subjects === undefined) return;
    autoStartedRef.current = true;

    if (activeSession) return;

    const targetSubjectId =
      activeSubjects.find(
        (s) =>
          s.title.toLowerCase().includes(todayContext.taskName.toLowerCase()) ||
          todayContext.taskName.toLowerCase().includes(s.title.toLowerCase())
      )?.id ||
      activeSubjects[0]?.id ||
      '';

    startFocusSession({
      subjectId: targetSubjectId,
      sessionType: inferSessionType(todayContext.categoryName),
    })
      .then(() => {
        navigate('/focus', { replace: true, state: null });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Could not start session.');
      });
  }, [todayContext, subjects, activeSession, activeSubjects, navigate]);


  const matchedSubjectId = todayContext
    ? activeSubjects.find(
        (s) =>
          s.title.toLowerCase().includes(todayContext.taskName.toLowerCase()) ||
          todayContext.taskName.toLowerCase().includes(s.title.toLowerCase())
      )?.id
    : undefined;

  const effectiveSubjectId =
    subjectId || matchedSubjectId || activeSubjects[0]?.id || '';


  async function handleStart(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await startFocusSession({
        subjectId: effectiveSubjectId,
        projectId: projectId || undefined,
        sessionType,
      });
      setFinishing(false);
      setConfirmAbandon(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start session.');
    }
  }

  async function handleBeginFinish() {
    if (!activeSession) return;
    setError(null);
    if (activeSession.status === 'running') {
      await pauseFocusSession(activeSession.id);
    }
    setFinishing(true);
    setConfirmAbandon(false);
  }

  async function handleFinish(e: FormEvent) {
    e.preventDefault();
    if (!activeSession) return;
    setError(null);
    try {
      await finishFocusSession(activeSession.id, {
        note: sessionNote,
        evidenceKind,
        evidenceNote,
        evidenceUrl,
        markTaskDone,
      });
      setFinishing(false);
      setSessionNote('');
      setEvidenceNote('');
      setEvidenceUrl('');
      setMarkTaskDone(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not finish session.');
    }
  }

  function startEditSession(s: Session) {
    setEditingSessionId(s.id);
    setEditSubjectId(s.subjectId);
    setEditMinutes(String(Math.round(s.accumulatedSeconds / 60)));
    setEditNote(s.note ?? '');
    setConfirmDeleteId(null);
  }

  async function handleSaveEditedSession(e: FormEvent) {
    e.preventDefault();
    if (!editingSessionId) return;
    await updateCompletedSession(editingSessionId, {
      subjectId: editSubjectId,
      durationMinutes: Number(editMinutes) || 0,
      note: editNote,
    });
    setEditingSessionId(null);
  }

  function subjectName(id: string) {
    return subjects?.find((s) => s.id === id)?.title ?? 'Unknown subject';
  }

  function taskName(id?: string) {
    if (!id) return null;
    return tasks?.find((t) => t.id === id)?.title ?? null;
  }

  const elapsedSeconds = activeSession
    ? calculateElapsedSeconds(activeSession, now)
    : 0;

  return (
    <section className="stack">
      <PageHeader
        title="Focus"
        subtitle="Timestamp-based session timer. Survives refresh and excludes pause time."
      />

      {error && (
        <div className="card" style={{ borderColor: 'var(--danger)' }}>
          <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.9rem' }}>
            {error}
          </p>
        </div>
      )}

      {todayContext && !activeSession && (
        <div className="card row-between" style={{ borderColor: 'var(--eink-stone-light)' }}>
          <div className="stack-sm" style={{ gap: '6px' }}>
            <span
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              Focusing from Today
            </span>
            <div className="row-wrap" style={{ gap: '8px' }}>
              <strong>{todayContext.checkpoint}</strong>
              <span className="badge">{todayContext.categoryName}</span>
              <span className="badge badge-primary">{todayContext.taskName}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 10px' }}
            onClick={() => setTodayContext(null)}
            aria-label="Clear Today context"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {!activeSession ? (
        <form className="card stack-sm" onSubmit={handleStart}>

          <div className="row-wrap">
            <div className="field" style={{ flex: '1 1 160px' }}>
              <label htmlFor="focus-subject">Subject</label>
              <select
                id="focus-subject"
                className="select"
                value={effectiveSubjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                {activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flex: '1 1 160px' }}>
              <label htmlFor="focus-project">Project (optional)</label>
              <select
                id="focus-project"
                className="select"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">None</option>
                {activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flex: '1 1 140px' }}>
              <label htmlFor="focus-type">Session type</label>
              <select
                id="focus-type"
                className="select"
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as SessionType)}
              >
                {SESSION_TYPES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            <Play size={16} />
            Start Focus Session
          </button>
        </form>
      ) : (
        <div className="card stack">
          <div className="row-between">
            <div className="row-wrap">
              <span
                className={
                  activeSession.status === 'running'
                    ? 'badge badge-primary'
                    : 'badge badge-warning'
                }
              >
                {activeSession.status.toUpperCase()}
              </span>
              <strong>{subjectName(activeSession.subjectId)}</strong>
              {taskName(activeSession.taskId) && (
                <span className="badge">{taskName(activeSession.taskId)}</span>
              )}
            </div>
            <span className="badge">{activeSession.sessionType}</span>
          </div>

          <div
            style={{
              fontSize: '3rem',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.03em',
              textAlign: 'center',
              padding: 'var(--space-2) 0',
            }}
          >
            {formatDuration(elapsedSeconds)}
          </div>

          {!finishing ? (
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              {activeSession.status === 'running' ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => pauseFocusSession(activeSession.id)}
                >
                  <Pause size={16} />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => resumeFocusSession(activeSession.id)}
                >
                  <Play size={16} />
                  Resume
                </button>
              )}

              <button
                type="button"
                className="btn-primary"
                onClick={handleBeginFinish}
              >
                <Square size={16} />
                Finish & Attach Proof
              </button>

              {!confirmAbandon ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setConfirmAbandon(true)}
                >
                  <XCircle size={16} />
                  Abandon
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                  onClick={() => abandonFocusSession(activeSession.id)}
                >
                  Confirm Abandon
                </button>
              )}
            </div>
          ) : (
            <form
              className="stack-sm"
              onSubmit={handleFinish}
              style={{
                borderTop: '1px solid var(--border-color)',
                paddingTop: '18px',
              }}
            >
              <div className="field">
                <label htmlFor="session-note">What did you finish?</label>
                <input
                  id="session-note"
                  type="text"
                  placeholder="Quick summary of this session..."
                  value={sessionNote}
                  onChange={(e) => setSessionNote(e.target.value)}
                />
              </div>

              <div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '0.82rem', padding: '6px 12px' }}
                  onClick={() => setShowProofFields((prev) => !prev)}
                >
                  {showProofFields ? 'Hide Proof' : '+ Attach Proof (Bonus XP)'}
                </button>
              </div>

              {showProofFields && (
                <div
                  className="stack-sm"
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'var(--eink-void)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div className="row-wrap">
                    <div className="field" style={{ flex: '1 1 160px' }}>
                      <label htmlFor="evidence-kind">Proof type</label>
                      <select
                        id="evidence-kind"
                        value={evidenceKind}
                        onChange={(e) =>
                          setEvidenceKind(e.target.value as EvidenceKind)
                        }
                      >
                        {EVIDENCE_KINDS.map((ek) => (
                          <option key={ek.value} value={ek.value}>
                            {ek.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field" style={{ flex: '2 1 200px' }}>
                      <label htmlFor="evidence-url">Link / Commit (optional)</label>
                      <input
                        id="evidence-url"
                        type="url"
                        placeholder="https://github.com/..."
                        value={evidenceUrl}
                        onChange={(e) => setEvidenceUrl(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="evidence-note">Proof note</label>
                    <input
                      id="evidence-note"
                      type="text"
                      placeholder="e.g., Solved 5 problems, tests passing"
                      value={evidenceNote}
                      onChange={(e) => setEvidenceNote(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="row-wrap" style={{ marginTop: '6px' }}>
                <button type="submit" className="btn-primary">
                  Save Session
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setFinishing(false)}
                >
                  Back to Timer
                </button>
              </div>
            </form>

          )}
        </div>
      )}

      <div className="stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Recent Sessions</h2>
        {recentSessions && recentSessions.length === 0 && (
          <div className="card">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No completed sessions yet. Start a short 1-minute test session above!
            </p>
          </div>
        )}
        {recentSessions?.slice(0, 5).map((s) => {
          const ev = allEvidence?.find((e) => e.sessionId === s.id);
          const isEditing = editingSessionId === s.id;

          return (
            <div key={s.id} className="card stack-sm">
              {isEditing ? (
                <form className="stack-sm" onSubmit={handleSaveEditedSession}>
                  <div className="row-wrap">
                    <div className="field" style={{ flex: '2 1 150px' }}>
                      <label>Subject</label>
                      <select
                        className="select"
                        value={editSubjectId}
                        onChange={(e) => setEditSubjectId(e.target.value)}
                      >
                        {subjects?.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field" style={{ flex: '1 1 100px' }}>
                      <label>Duration (min)</label>
                      <input
                        type="number"
                        min={0}
                        className="input"
                        value={editMinutes}
                        onChange={(e) => setEditMinutes(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Session note</label>
                    <input
                      className="input"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                    />
                  </div>
                  <div className="row-wrap">
                    <button type="submit" className="btn-primary">
                      Save
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setEditingSessionId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="row-between">
                    <div className="row-wrap">
                      <strong>{subjectName(s.subjectId)}</strong>
                      <span className="badge">
                        {formatDuration(s.accumulatedSeconds)}
                      </span>
                      {ev ? (
                        <span className="badge badge-primary">
                          Proof: {ev.kind}
                        </span>
                      ) : (
                        <span className="badge badge-warning">No proof</span>
                      )}
                    </div>

                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ minHeight: '28px', fontSize: '0.78rem' }}
                        onClick={() => startEditSession(s)}
                      >
                        Edit
                      </button>
                      {confirmDeleteId === s.id ? (
                        <>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{
                              minHeight: '28px',
                              fontSize: '0.78rem',
                              borderColor: 'var(--danger)',
                              color: 'var(--danger)',
                            }}
                            onClick={() => {
                              deleteCompletedSession(s.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ minHeight: '28px', fontSize: '0.78rem' }}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ minHeight: '28px', fontSize: '0.78rem' }}
                          onClick={() => setConfirmDeleteId(s.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {s.note && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {s.note}
                    </p>
                  )}
                  {ev && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Evidence: {ev.note} {ev.url ? `(${ev.url})` : ''}
                    </p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}