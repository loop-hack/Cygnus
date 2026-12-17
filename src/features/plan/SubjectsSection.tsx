import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '../../db/schema';
import type { Subject } from '../../domain/types';
import { createSubject, deleteSubject, updateSubject } from './planService';

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function SubjectsSection() {
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const catalogTasks = useLiveQuery(() => db.catalogTasks.toArray(), []);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const allSubjects = [...(subjects ?? [])].sort(
    (a, b) => a.createdAt - b.createdAt
  );

  const taskCountMap = new Map<string, number>();
  for (const t of catalogTasks ?? []) {
    if (t.subjectId) {
      taskCountMap.set(t.subjectId, (taskCountMap.get(t.subjectId) ?? 0) + 1);
    }
  }

  const sessionStatsMap = new Map<string, { count: number; seconds: number }>();
  for (const s of sessions ?? []) {
    if (s.status === 'abandoned') continue;
    const prev = sessionStatsMap.get(s.subjectId) ?? { count: 0, seconds: 0 };
    sessionStatsMap.set(s.subjectId, {
      count: prev.count + 1,
      seconds: prev.seconds + (s.accumulatedSeconds || 0),
    });
  }

  function startEdit(subject: Subject) {
    setConfirmDeleteId(null);
    setDeleteError(null);
    setEditingId(subject.id);
    setTitle(subject.title);
    setCategory(subject.category);
    setShowForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setCategory('');
    setShowForm(false);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await updateSubject(editingId, { title, category });
      } else {
        await createSubject({ title, category });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subject.');
    }
  }

  async function handleConfirmDelete(id: string) {
    setDeleteError(null);
    try {
      await deleteSubject(id);
      setConfirmDeleteId(null);
      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Failed to delete subject.'
      );
    }
  }

  const isFormOpen =
    showForm ||
    editingId !== null ||
    (subjects !== undefined && subjects.length === 0);

  return (
    <div className="stack">
      <div className="subject-toolbar">
        <div>
          <h2 className="subject-heading">Subjects ({allSubjects.length})</h2>
          <p className="subject-sub">
            Tag tasks in Plan and Today to track focused time per subject.
          </p>
        </div>

        {!isFormOpen && (
          <button
            type="button"
            className="btn-primary subject-add-toggle"
            onClick={() => {
              setConfirmDeleteId(null);
              setDeleteError(null);
              setShowForm(true);
            }}
          >
            <Plus size={15} /> New Subject
          </button>
        )}
      </div>

      {isFormOpen && (
        <form className="card stack-sm" onSubmit={handleSubmit}>
          <div className="plan-form-row">
            <div className="field plan-field-grow">
              <label htmlFor="subject-title">
                {editingId ? 'Edit subject' : 'Subject name'}
              </label>
              <input
                id="subject-title"
                className="input"
                placeholder="e.g. Python, Linear Algebra"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field plan-field-side">
              <label htmlFor="subject-category">Group</label>
              <input
                id="subject-category"
                className="input"
                placeholder="e.g. Systems, AI"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.85rem' }}>
              {error}
            </p>
          )}

          <div className="row-wrap" style={{ gap: '8px' }}>
            <button type="submit" className="btn-primary">
              {editingId ? 'Save Changes' : 'Add Subject'}
            </button>
            {(allSubjects.length > 0 || editingId) && (
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {deleteError && (
        <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.85rem' }}>
          {deleteError}
        </p>
      )}

      {allSubjects.length > 0 && (
        <div className="subject-list">
          {allSubjects.map((subject) => {
            const taskCount = taskCountMap.get(subject.id) ?? 0;
            const stats = sessionStatsMap.get(subject.id) ?? {
              count: 0,
              seconds: 0,
            };
            const isConfirming = confirmDeleteId === subject.id;

            return (
              <div key={subject.id} className="subject-card">
                <div className="subject-card-head">
                  <div className="subject-title-wrap">
                    <span className="subject-status-dot active" aria-hidden="true" />
                    <h4 className="subject-title">{subject.title}</h4>
                  </div>

                  <div className="subject-actions">
                    <button
                      type="button"
                      className="subject-icon-btn"
                      onClick={() => startEdit(subject)}
                      aria-label={`Edit ${subject.title}`}
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className={
                        isConfirming
                          ? 'subject-icon-btn danger active'
                          : 'subject-icon-btn danger'
                      }
                      onClick={() => {
                        setDeleteError(null);
                        setConfirmDeleteId(isConfirming ? null : subject.id);
                      }}
                      aria-label={`Delete ${subject.title}`}
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="subject-badges">
                  <span className="subject-chip">{subject.category}</span>
                </div>

                {isConfirming && (
                  <div className="subject-delete-confirm">
                    <span className="subject-delete-text">
                      Delete <strong>{subject.title}</strong>?{' '}
                      {taskCount > 0 || stats.count > 0
                        ? 'Linked tasks will be unlinked; past sessions stay saved.'
                        : 'This removes the subject from Plan and Today.'}
                    </span>
                    <div className="subject-delete-btns">
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                        onClick={() => void handleConfirmDelete(subject.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                <div className="subject-stats">
                  <span>
                    {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {stats.count} {stats.count === 1 ? 'session' : 'sessions'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {stats.seconds > 0
                      ? `${formatDuration(stats.seconds)} focused`
                      : 'No focus yet'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}