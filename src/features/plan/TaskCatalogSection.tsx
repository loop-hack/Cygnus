import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2, Plus, Star } from 'lucide-react';
import { db } from '../../db/schema';
import type { Importance } from '../../domain/types';

export function TaskCatalogSection() {
  const categories = useLiveQuery(
    () => db.taskCategories.orderBy('createdAt').toArray(),
    []
  );
  const endGoals = useLiveQuery(
    () => db.endGoals.orderBy('createdAt').toArray(),
    []
  );
  const catalogTasks = useLiveQuery(
    () => db.catalogTasks.orderBy('createdAt').toArray(),
    []
  );

  // End Goal form state
  const [newEndGoal, setNewEndGoal] = useState('');

  // Category form state
  const [newCategory, setNewCategory] = useState('');

  // Task form state
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [taskName, setTaskName] = useState('');
  const [importance, setImportance] = useState<Importance>(3);
  const [selectedEndGoalId, setSelectedEndGoalId] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  async function handleAddEndGoal(e: React.FormEvent) {
    e.preventDefault();
    const title = newEndGoal.trim();
    if (!title) return;
    await db.endGoals.add({
      id: crypto.randomUUID(),
      title,
      createdAt: Date.now(),
    });
    setNewEndGoal('');
  }

  async function handleDeleteEndGoal(id: string) {
    // Clear reference from any catalog tasks pointing to this end goal
    const linked = await db.catalogTasks.where('endGoalId').equals(id).toArray();
    await Promise.all(
      linked.map((t) => db.catalogTasks.update(t.id, { endGoalId: undefined }))
    );
    await db.endGoals.delete(id);
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    const id = crypto.randomUUID();
    await db.taskCategories.add({
      id,
      name,
      createdAt: Date.now(),
    });
    setNewCategory('');
    if (!selectedCategoryId) {
      setSelectedCategoryId(id);
    }
  }

  async function handleDeleteCategory(id: string) {
    await db.catalogTasks.where('categoryId').equals(id).delete();
    await db.todayEntries.where('categoryId').equals(id).delete();
    await db.taskCategories.delete(id);
    if (selectedCategoryId === id) {
      setSelectedCategoryId('');
    }
  }

  async function handleAddCatalogTask(e: React.FormEvent) {
    e.preventDefault();
    const name = taskName.trim();
    if (!name || !selectedCategoryId) return;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await db.catalogTasks.add({
      id: crypto.randomUUID(),
      categoryId: selectedCategoryId,
      name,
      importance,
      endGoalId: selectedEndGoalId || undefined,
      tags,
      createdAt: Date.now(),
    });

    setTaskName('');
    setImportance(3);
    setTagsInput('');
  }

  async function handleDeleteCatalogTask(id: string) {
    await db.todayEntries.where('catalogTaskId').equals(id).delete();
    await db.catalogTasks.delete(id);
  }

  const endGoalMap = new Map((endGoals ?? []).map((g) => [g.id, g.title]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  return (
    <div className="stack">
      {/* 1. End Goals */}
      <div className="card stack-sm">
        <h3 style={{ margin: 0 }}>End Goals</h3>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Add or delete end goals (e.g., Software Engineering, GATE, Research) to tag your tasks.
        </p>

        <form onSubmit={handleAddEndGoal} className="row-wrap" style={{ gap: '8px' }}>
          <input
            type="text"
            placeholder="e.g. Software Engineering"
            value={newEndGoal}
            onChange={(e) => setNewEndGoal(e.target.value)}
            style={{ flex: '1 1 200px' }}
          />
          <button type="submit" className="btn-primary">
            <Plus size={16} /> Add End Goal
          </button>
        </form>

        <div className="row-wrap" style={{ gap: '8px', marginTop: '4px' }}>
          {(endGoals ?? []).length === 0 ? (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              No end goals yet.
            </span>
          ) : (
            (endGoals ?? []).map((g) => (
              <span
                key={g.id}
                className="badge badge-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                {g.title}
                <button
                  type="button"
                  onClick={() => handleDeleteEndGoal(g.id)}
                  aria-label={`Delete ${g.title}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'inline-flex',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* 2. Task Categories */}
      <div className="card stack-sm">
        <h3 style={{ margin: 0 }}>Task Categories</h3>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Categories appear in the first dropdown on Today (e.g., Book, Project, College, GATE).
        </p>

        <form onSubmit={handleAddCategory} className="row-wrap" style={{ gap: '8px' }}>
          <input
            type="text"
            placeholder="e.g. Book, Project, College, GATE"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={{ flex: '1 1 200px' }}
          />
          <button type="submit" className="btn-primary">
            <Plus size={16} /> Add Category
          </button>
        </form>

        <div className="row-wrap" style={{ gap: '8px', marginTop: '4px' }}>
          {(categories ?? []).length === 0 ? (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              No categories yet.
            </span>
          ) : (
            (categories ?? []).map((c) => (
              <span
                key={c.id}
                className="badge"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                {c.name}
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id)}
                  aria-label={`Delete ${c.name}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'inline-flex',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* 3. Tasks inside Categories */}
      <div className="card stack-sm">
        <h3 style={{ margin: 0 }}>Tasks in Categories</h3>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Add tasks under a category with importance (1–5), an end goal, and custom tags.
        </p>

        <form onSubmit={handleAddCatalogTask} className="stack-sm">
          <div className="row-wrap" style={{ gap: '8px' }}>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              style={{ flex: '1 1 160px' }}
              required
            >
              <option value="">Select Category...</option>
              {(categories ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Task Name (e.g. AI/ML, Blockchain, Cygnus)"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              style={{ flex: '2 1 220px' }}
              required
            />
          </div>

          <div className="row-wrap" style={{ gap: '8px', alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
              Importance:
              <select
                value={importance}
                onChange={(e) => setImportance(Number(e.target.value) as Importance)}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </label>

            <select
              value={selectedEndGoalId}
              onChange={(e) => setSelectedEndGoalId(e.target.value)}
              style={{ flex: '1 1 180px' }}
            >
              <option value="">End Goal (Optional)</option>
              {(endGoals ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  End Goal: {g.title}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Extra tags (comma separated)"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              style={{ flex: '1 1 180px' }}
            />

            <button type="submit" className="btn-primary">
              <Plus size={16} /> Add Task
            </button>
          </div>
        </form>

        {/* List of saved catalog tasks */}
        <div className="stack-sm" style={{ marginTop: '8px' }}>
          {(catalogTasks ?? []).length === 0 ? (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              No tasks added yet.
            </span>
          ) : (
            (catalogTasks ?? []).map((t) => (
              <div
                key={t.id}
                className="row-between"
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #2a2a2a)',
                }}
              >
                <div className="stack-sm" style={{ gap: '4px' }}>
                  <div className="row-wrap" style={{ gap: '6px', alignItems: 'center' }}>
                    <strong>{t.name}</strong>
                    <span className="badge">{categoryMap.get(t.categoryId) ?? 'Uncategorized'}</span>
                    <span
                      className="badge"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                    >
                      <Star size={12} /> {t.importance}/5
                    </span>
                    {t.endGoalId && endGoalMap.has(t.endGoalId) && (
                      <span className="badge badge-primary">
                        Goal: {endGoalMap.get(t.endGoalId)}
                      </span>
                    )}
                    {t.tags.map((tag) => (
                      <span key={tag} className="badge">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleDeleteCatalogTask(t.id)}
                  aria-label={`Delete ${t.name}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}