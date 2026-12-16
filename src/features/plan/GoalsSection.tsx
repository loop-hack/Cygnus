import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Goal, GoalType } from '../../domain/types';
import { createGoal, setGoalActive, updateGoal } from './planService';

export function GoalsSection() {
  const goals = useLiveQuery(() => db.goals.orderBy('priority').toArray(), []);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<GoalType>('supporting');
  const [targetDate, setTargetDate] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeGoals = goals?.filter((g) => g.active) ?? [];
  const overGoalLimit = activeGoals.length > 2;

  function startEdit(goal: Goal) {
    setEditingId(goal.id);
    setTitle(goal.title);
    setType(goal.type);
    setTargetDate(goal.targetDate ?? '');
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setType('supporting');
    setTargetDate('');
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await updateGoal(editingId, { title, type, targetDate });
      } else {
        await createGoal({ title, type, targetDate });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save goal.');
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Goals</h2>
        <span className={overGoalLimit ? 'badge badge-warning' : 'badge'}>
          {activeGoals.length} active (recommended: 1 primary + 1 supporting)
        </span>
      </div>

      <form className="card stack-sm" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="goal-title">
            {editingId ? 'Edit goal title' : 'New goal'}
          </label>
          <input
            id="goal-title"
            className="input"
            placeholder="e.g., AI engineering & research foundations"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="row-wrap">
          <div className="field" style={{ flex: '1 1 140px' }}>
            <label htmlFor="goal-type">Track type</label>
            <select
              id="goal-type"
              className="select"
              value={type}
              onChange={(e) => setType(e.target.value as GoalType)}
            >
              <option value="primary">Primary</option>
              <option value="supporting">Supporting</option>
            </select>
          </div>

          <div className="field" style={{ flex: '1 1 140px' }}>
            <label htmlFor="goal-date">Target date (optional)</label>
            <input
              id="goal-date"
              type="date"
              className="input"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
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
            {editingId ? 'Save Goal' : 'Add Goal'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="stack-sm">
        {goals?.map((goal) => (
          <div key={goal.id} className="card row-between">
            <div className="stack-sm" style={{ gap: '4px' }}>
              <div className="row-wrap">
                <strong style={{ opacity: goal.active ? 1 : 0.55 }}>
                  {goal.title}
                </strong>
                <span
                  className={
                    goal.type === 'primary' ? 'badge badge-primary' : 'badge'
                  }
                >
                  {goal.type}
                </span>
                {!goal.active && (
                  <span className="badge badge-muted">inactive</span>
                )}
              </div>
              {goal.targetDate && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Target: {goal.targetDate}
                </span>
              )}
            </div>

            <div className="row-wrap">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => startEdit(goal)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setGoalActive(goal.id, !goal.active)}
              >
                {goal.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}