import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2, Plus, Star } from 'lucide-react';
import { db } from '../../db/schema';
import type { Importance, ProjectStatus, TaskCategory } from '../../domain/types';

const PROJECT_STATUS_RANK: Record<ProjectStatus, number> = {
  active: 0,
  paused: 1,
  completed: 2,
  archived: 3,
};

function isProjectCategory(category: TaskCategory | undefined): boolean {
  if (!category) return false;
  return (
    category.kind === 'project' || /\bprojects?\b/i.test(category.name.trim())
  );
}

export function TaskCatalogSection() {
  const categories = useLiveQuery(
    () => db.taskCategories.orderBy('createdAt').toArray(),
    []
  );
  const endGoals = useLiveQuery(
    () => db.endGoals.orderBy('createdAt').toArray(),
    []
  );
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const catalogTasks = useLiveQuery(
    () => db.catalogTasks.orderBy('createdAt').toArray(),
    []
  );

  const [newEndGoal, setNewEndGoal] = useState('');
  const [newCategory, setNewCategory] = useState('');

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [taskName, setTaskName] = useState('');
  const [importance, setImportance] = useState<Importance>(3);
  const [selectedEndGoalId, setSelectedEndGoalId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  const selectedCategory = (categories ?? []).find(
    (c) => c.id === selectedCategoryId
  );
  const showProjectField = isProjectCategory(selectedCategory);

  const activeSubjects = (subjects ?? []).filter((s) => s.active);
  const selectableProjects = (projects ?? [])
    .filter((p) => p.status === 'active' || p.status === 'paused')
    .sort((a, b) => PROJECT_STATUS_RANK[a.status] - PROJECT_STATUS_RANK[b.status]);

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
      kind: /\bprojects?\b/i.test(name) ? 'project' : 'general',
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
      setSelectedProjectId('');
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
      subjectId: selectedSubjectId || undefined,
      projectId: showProjectField && selectedProjectId ? selectedProjectId : undefined,
      tags,
      createdAt: Date.now(),
    });

    setTaskName('');
    setImportance(3);
    setSelectedSubjectId('');
    setSelectedProjectId('');
    setTagsInput('');
  }

  async function handleDeleteCatalogTask(id: string) {
    await db.todayEntries.where('catalogTaskId').equals(id).delete();
    await db.catalogTasks.delete(id);
  }

  const endGoalMap = new Map((endGoals ?? []).map((g) => [g.id, g.title]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const subjectMap = new Map((subjects ?? []).map((s) => [s.id, s.title]));
  const projectMap = new Map((projects ?? []).map((p) => [p.id, p.title]));
  const taskList = catalogTasks ?? [];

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

      {/* 3. Add Task */}
      <div className="card stack-sm">
        <h3 style={{ margin: 0 }}>Add Task</h3>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Link tasks to a subject so Focus sessions and Progress stats roll up cleanly.
        </p>

        <form onSubmit={handleAddCatalogTask} className="plan-form">
          <div className="plan-form-row">
            <select
              className="plan-form-cat"
              value={selectedCategoryId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedCategoryId(nextId);
                const nextCat = (categories ?? []).find((c) => c.id === nextId);
                if (!isProjectCategory(nextCat)) {
                  setSelectedProjectId('');
                }
              }}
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
              className="plan-form-name"
              placeholder="Task name (e.g. DSA, OS)"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              required
            />
          </div>

          {showProjectField && (
            <div className="plan-conditional-field">
              {selectableProjects.length > 0 ? (
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  aria-label="Project"
                >
                  <option value="">Project (Optional)</option>
                  {selectableProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                      {p.status === 'paused' ? ' (Paused)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="plan-inline-hint">
                  No active projects yet.{' '}
                  <Link to="/plan?tab=projects" className="plan-inline-link">
                    Add one in Projects
                  </Link>
                </p>
              )}
            </div>
          )}

          <div className="plan-form-meta">
            <select
              className="plan-form-goal"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              aria-label="Subject"
            >
              <option value="">Subject (Optional)</option>
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <div className="plan-importance-row">
              <label htmlFor="task-importance">Importance</label>
              <select
                id="task-importance"
                value={importance}
                onChange={(e) =>
                  setImportance(Number(e.target.value) as Importance)
                }
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </div>

            <select
              className="plan-form-goal"
              value={selectedEndGoalId}
              onChange={(e) => setSelectedEndGoalId(e.target.value)}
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
              className="plan-form-tags"
              placeholder="Extra tags (comma separated)"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />

            <button type="submit" className="btn-primary plan-submit-btn">
              <Plus size={16} /> Add Task
            </button>
          </div>
        </form>
      </div>

      {/* 4. Saved Tasks */}
      <div className="card stack-sm">
        <div className="row-between">
          <h3 style={{ margin: 0 }}>Tasks ({taskList.length})</h3>
        </div>

        <div className="plan-task-list">
          {taskList.length === 0 ? (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              No tasks added yet.
            </span>
          ) : (
            taskList.map((t) => (
              <div key={t.id} className="plan-task-item">
                <div className="plan-task-head">
                  <h4 className="plan-task-title">{t.name}</h4>
                  <button
                    type="button"
                    className="btn-secondary plan-task-delete"
                    style={{ padding: '6px 8px' }}
                    onClick={() => handleDeleteCatalogTask(t.id)}
                    aria-label={`Delete ${t.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="plan-task-meta">
                  <span className="badge">
                    {categoryMap.get(t.categoryId) ?? 'Uncategorized'}
                  </span>
                  {t.projectId && projectMap.has(t.projectId) && (
                    <span className="badge badge-primary">
                      {projectMap.get(t.projectId)}
                    </span>
                  )}
                  {t.subjectId && subjectMap.has(t.subjectId) && (
                    <span className="badge">{subjectMap.get(t.subjectId)}</span>
                  )}
                  <span className="badge">
                    <Star size={12} /> {t.importance}/5
                  </span>
                  {t.endGoalId && endGoalMap.has(t.endGoalId) && (
                    <span className="badge badge-primary">
                      {endGoalMap.get(t.endGoalId)}
                    </span>
                  )}
                  {t.tags.map((tag, idx) => (
                    <span key={`${tag}-${idx}`} className="plan-task-tag">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}