import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import {
  calculateEvidenceStats,
  calculateGoalAllocation,
  calculateSubjectTotals,
  formatMinutesOrHours,
  safePercent,
} from '../../domain/analytics';
import type { Resource, ResourceKind } from '../../domain/types';
import { PageHeader } from '../../components/PageHeader';
import { ActivityCalendar } from './ActivityCalendar';


function ProgressBar({ percent, warning }: { percent: number; warning?: boolean }) {
  return (
    <div
      style={{
        height: '8px',
        width: '100%',
        borderRadius: '999px',
        background: 'var(--bg-app)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: '100%',
          width: `${Math.min(100, Math.max(0, percent))}%`,
          background: warning ? 'var(--warning)' : 'var(--accent)',
          transition: 'width 0.2s ease',
        }}
      />
    </div>
  );
}

export function ProgressPage() {
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const mappings = useLiveQuery(() => db.mappings.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), []);
  const evidence = useLiveQuery(() => db.evidence.toArray(), []);
  const resources = useLiveQuery(() => db.resources.toArray(), []);

  const activeSubjects = subjects?.filter((s) => s.active) ?? [];

  // Resource form state
  const [resTitle, setResTitle] = useState('');
  const [resSubjectId, setResSubjectId] = useState('');
  const [resKind, setResKind] = useState<ResourceKind>('book');
  const [resUnits, setResUnits] = useState('12');
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allocation = calculateGoalAllocation(
    sessions ?? [],
    goals ?? [],
    mappings ?? []
  );
  const subjectTotals = calculateSubjectTotals(sessions ?? [], subjects ?? []);
  const evidenceStats = calculateEvidenceStats(tasks ?? [], evidence ?? []);

  function startEditResource(r: Resource) {
    setEditingResId(r.id);
    setResTitle(r.title);
    setResSubjectId(r.subjectId);
    setResKind(r.kind);
    setResUnits(String(r.totalUnits));
    setConfirmDeleteId(null);
  }

  function resetResourceForm() {
    setEditingResId(null);
    setResTitle('');
    setResSubjectId('');
    setResKind('book');
    setResUnits('12');
  }

  async function handleSaveResource(e: FormEvent) {
    e.preventDefault();
    const title = resTitle.trim();
    const totalUnits = Math.max(1, parseInt(resUnits, 10) || 1);
    const subjectId = resSubjectId || activeSubjects[0]?.id || '';
    if (!title || !subjectId) return;

    if (editingResId) {
      const existing = await db.resources.get(editingResId);
      if (existing) {
        await db.resources.update(editingResId, {
          title,
          subjectId,
          kind: resKind,
          totalUnits,
          completedUnits: Math.min(existing.completedUnits, totalUnits),
          masteredUnits: Math.min(existing.masteredUnits, totalUnits),
        });
      }
    } else {
      await db.resources.add({
        id: crypto.randomUUID(),
        subjectId,
        title,
        kind: resKind,
        totalUnits,
        completedUnits: 0,
        masteredUnits: 0,
        createdAt: Date.now(),
      });
    }
    resetResourceForm();
  }

  async function handleDeleteResource(id: string) {
    await db.resources.delete(id);
    if (editingResId === id) resetResourceForm();
    setConfirmDeleteId(null);
  }

  async function adjustUnit(
    id: string,
    field: 'completedUnits' | 'masteredUnits',
    delta: number,
    max: number
  ) {
    const item = await db.resources.get(id);
    if (!item) return;
    const next = Math.min(max, Math.max(0, item[field] + delta));
    await db.resources.update(id, { [field]: next });
  }

  return (
    <section className="stack">
      <PageHeader
        title="Progress"
        subtitle="Goal alignment, exploration share, evidence rate, and resource coverage vs. mastery."
      />

      <ActivityCalendar />

      {/* Goal Allocation & Exploration */}
      <div className="card stack-sm">
        <div className="row-between">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Goal Allocation</h2>
          <span className="badge badge-primary">
            Total: {formatMinutesOrHours(allocation.totalSeconds)}
          </span>
        </div>

        {allocation.byGoal.map((g) => {
          const pct = safePercent(g.seconds, allocation.totalSeconds);
          return (
            <div key={g.goalId} className="stack-sm" style={{ gap: '4px' }}>
              <div className="row-between" style={{ fontSize: '0.88rem' }}>
                <span>{g.title}</span>
                <span>
                  {formatMinutesOrHours(g.seconds)} ({pct}%)
                </span>
              </div>
              <ProgressBar percent={pct} />
            </div>
          );
        })}

        <div className="stack-sm" style={{ gap: '4px', paddingTop: '4px' }}>
          <div className="row-between" style={{ fontSize: '0.88rem' }}>
            <span>Exploration (unmapped subjects)</span>
            <span
              className={
                allocation.explorationPercent > 15
                  ? 'badge badge-warning'
                  : 'badge'
              }
            >
              {formatMinutesOrHours(allocation.explorationSeconds)} (
              {allocation.explorationPercent}% / 15% cap)
            </span>
          </div>
          <ProgressBar
            percent={allocation.explorationPercent}
            warning={allocation.explorationPercent > 15}
          />
        </div>
      </div>

      {/* Subject Totals & Evidence Rate */}
      <div className="row-wrap" style={{ alignItems: 'stretch' }}>
        <div className="card stack-sm" style={{ flex: '1 1 260px' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Time by Subject</h2>
          {subjectTotals.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Complete a focus session to see subject breakdown.
            </p>
          ) : (
            subjectTotals.map((s) => (
              <div key={s.subjectId} className="row-between" style={{ fontSize: '0.88rem' }}>
                <span>{s.title}</span>
                <strong>{formatMinutesOrHours(s.seconds)}</strong>
              </div>
            ))
          )}
        </div>

        <div className="card stack-sm" style={{ flex: '1 1 220px' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Evidence Rate</h2>
          <div style={{ fontSize: '2rem', fontWeight: 700 }}>
            {evidenceStats.ratePercent}%
          </div>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {evidenceStats.tasksWithEvidence} of {evidenceStats.completedTasks}{' '}
            completed tasks have attached proof.
          </p>
        </div>
      </div>

      {/* Learning Resources: Coverage vs Mastery */}
      <div className="stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
          Learning Resources (Coverage vs. Mastery)
        </h2>

        <form className="card stack-sm" onSubmit={handleSaveResource}>
          <div className="row-wrap">
            <div className="field" style={{ flex: '2 1 180px' }}>
              <label htmlFor="res-title">
                {editingResId ? 'Edit resource' : 'Book / course / problem set'}
              </label>
              <input
                id="res-title"
                className="input"
                placeholder="e.g., Linear Algebra Done Right"
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
              />
            </div>

            <div className="field" style={{ flex: '1 1 130px' }}>
              <label htmlFor="res-subject">Subject</label>
              <select
                id="res-subject"
                className="select"
                value={resSubjectId || activeSubjects[0]?.id || ''}
                onChange={(e) => setResSubjectId(e.target.value)}
              >
                {activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flex: '1 1 110px' }}>
              <label htmlFor="res-kind">Type</label>
              <select
                id="res-kind"
                className="select"
                value={resKind}
                onChange={(e) => setResKind(e.target.value as ResourceKind)}
              >
                <option value="book">Book</option>
                <option value="course">Course</option>
                <option value="problem_set">Problem set</option>
                <option value="paper">Paper</option>
                <option value="module">Module</option>
              </select>
            </div>

            <div className="field" style={{ flex: '0 1 90px' }}>
              <label htmlFor="res-units">Units</label>
              <input
                id="res-units"
                type="number"
                min={1}
                className="input"
                value={resUnits}
                onChange={(e) => setResUnits(e.target.value)}
              />
            </div>
          </div>

          <div className="row-wrap">
            <button type="submit" className="btn-primary">
              {editingResId ? 'Save Resource' : 'Add Resource'}
            </button>
            {editingResId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={resetResourceForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {resources?.map((r) => {
          const covPct = safePercent(r.completedUnits, r.totalUnits);
          const masPct = safePercent(r.masteredUnits, r.totalUnits);
          return (
            <div key={r.id} className="card stack-sm">
              <div className="row-between">
                <div className="row-wrap">
                  <strong>{r.title}</strong>
                  <span className="badge">{r.kind}</span>
                </div>

                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: '30px', fontSize: '0.8rem' }}
                    onClick={() => startEditResource(r)}
                  >
                    Edit
                  </button>
                  {confirmDeleteId === r.id ? (
                    <>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{
                          minHeight: '30px',
                          fontSize: '0.8rem',
                          borderColor: 'var(--danger)',
                          color: 'var(--danger)',
                        }}
                        onClick={() => handleDeleteResource(r.id)}
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ minHeight: '30px', fontSize: '0.8rem' }}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ minHeight: '30px', fontSize: '0.8rem' }}
                      onClick={() => setConfirmDeleteId(r.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="row-between" style={{ fontSize: '0.85rem' }}>
                <span>
                  Coverage: {r.completedUnits}/{r.totalUnits} ({covPct}%)
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: '28px' }}
                    onClick={() => adjustUnit(r.id, 'completedUnits', -1, r.totalUnits)}
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: '28px' }}
                    onClick={() => adjustUnit(r.id, 'completedUnits', 1, r.totalUnits)}
                  >
                    +1
                  </button>
                </div>
              </div>
              <ProgressBar percent={covPct} />

              <div className="row-between" style={{ fontSize: '0.85rem' }}>
                <span>
                  Mastered: {r.masteredUnits}/{r.totalUnits} ({masPct}%)
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: '28px' }}
                    onClick={() => adjustUnit(r.id, 'masteredUnits', -1, r.totalUnits)}
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: '28px' }}
                    onClick={() => adjustUnit(r.id, 'masteredUnits', 1, r.totalUnits)}
                  >
                    +1
                  </button>
                </div>
              </div>
              <ProgressBar percent={masPct} />
            </div>
          );
        })}
      </div>
    </section>
  );
}