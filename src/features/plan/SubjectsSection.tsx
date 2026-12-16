import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Subject } from '../../domain/types';
import {
  createSubject,
  setMappingWeight,
  setSubjectActive,
  updateSubject,
} from './planService';

export function SubjectsSection() {
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const goals = useLiveQuery(() => db.goals.orderBy('priority').toArray(), []);
  const mappings = useLiveQuery(() => db.mappings.toArray(), []);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeGoals = goals?.filter((g) => g.active) ?? [];

  function getWeight(subjectId: string, goalId: string): number {
    return (
      mappings?.find((m) => m.subjectId === subjectId && m.goalId === goalId)
        ?.weight ?? 0
    );
  }

  function startEdit(subject: Subject) {
    setEditingId(subject.id);
    setTitle(subject.title);
    setCategory(subject.category);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setCategory('');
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

  return (
    <div className="stack">
      <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
        Subjects & Goal Weights (0–5)
      </h2>

      <form className="card stack-sm" onSubmit={handleSubmit}>
        <div className="row-wrap">
          <div className="field" style={{ flex: '2 1 180px' }}>
            <label htmlFor="subject-title">
              {editingId ? 'Edit subject' : 'New subject'}
            </label>
            <input
              id="subject-title"
              className="input"
              placeholder="e.g., Neuroscience, Python, Linear Algebra"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field" style={{ flex: '1 1 130px' }}>
            <label htmlFor="subject-category">Category</label>
            <input
              id="subject-category"
              className="input"
              placeholder="e.g., AI & ML, Science"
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

        <div className="row-wrap">
          <button type="submit" className="btn-primary">
            {editingId ? 'Save Subject' : 'Add Subject'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="stack-sm">
        {subjects?.map((subject) => {
          const totalWeight = activeGoals.reduce(
            (sum, g) => sum + getWeight(subject.id, g.id),
            0
          );

          return (
            <div key={subject.id} className="card stack-sm">
              <div className="row-between">
                <div className="row-wrap">
                  <strong style={{ opacity: subject.active ? 1 : 0.55 }}>
                    {subject.title}
                  </strong>
                  <span className="badge">{subject.category}</span>
                  {totalWeight === 0 && (
                    <span className="badge badge-warning">Exploration</span>
                  )}
                  {!subject.active && (
                    <span className="badge badge-muted">inactive</span>
                  )}
                </div>

                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => startEdit(subject)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setSubjectActive(subject.id, !subject.active)}
                  >
                    {subject.active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>

              {subject.active && activeGoals.length > 0 && (
                <div className="stack-sm" style={{ paddingTop: '4px' }}>
                  {activeGoals.map((goal) => {
                    const weight = getWeight(subject.id, goal.id);
                    return (
                      <div key={goal.id} className="row-between">
                        <span
                          style={{
                            fontSize: '0.85rem',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {goal.title}
                        </span>
                        <select
                          aria-label={`Weight for ${subject.title} toward ${goal.title}`}
                          className="select"
                          style={{ width: '90px', minHeight: '34px' }}
                          value={weight}
                          onChange={(e) =>
                            setMappingWeight(
                              subject.id,
                              goal.id,
                              Number(e.target.value)
                            )
                          }
                        >
                          {[0, 1, 2, 3, 4, 5].map((w) => (
                            <option key={w} value={w}>
                              {w} {w === 0 ? '(none)' : w === 5 ? '(core)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}