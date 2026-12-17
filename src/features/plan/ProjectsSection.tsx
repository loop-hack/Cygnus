import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, ChevronUp, Pencil, Plus } from 'lucide-react';
import { db } from '../../db/schema';
import type { Project, ProjectStatus } from '../../domain/types';
import {
  createGoal,
  createProject,
  setProjectStatus,
  updateProject,
} from './planService';

const STATUS_RANK: Record<ProjectStatus, number> = {
  active: 0,
  paused: 1,
  completed: 2,
  archived: 3,
};

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function ProjectsSection() {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const catalogTasks = useLiveQuery(() => db.catalogTasks.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);

  const allProjects = projects ?? [];
  const activeGoals = (goals ?? []).filter((g) => g.active);
  const activeProjects = allProjects.filter((p) => p.status === 'active');

  const openProjects = allProjects
    .filter((p) => p.status === 'active' || p.status === 'paused')
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);

  const closedProjects = allProjects
    .filter((p) => p.status === 'completed' || p.status === 'archived')
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);

  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState('');
  const [definitionOfDone, setDefinitionOfDone] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedGoalId = goalId || activeGoals[0]?.id || '';
  const selectedInactiveGoal =
    selectedGoalId && !activeGoals.some((g) => g.id === selectedGoalId)
      ? (goals ?? []).find((g) => g.id === selectedGoalId)
      : undefined;

  const taskCountMap = new Map<string, number>();
  for (const t of catalogTasks ?? []) {
    if (t.projectId) {
      taskCountMap.set(t.projectId, (taskCountMap.get(t.projectId) ?? 0) + 1);
    }
  }

  const sessionStatsMap = new Map<string, { count: number; seconds: number }>();
  for (const s of sessions ?? []) {
    if (!s.projectId || s.status === 'abandoned') continue;
    const prev = sessionStatsMap.get(s.projectId) ?? { count: 0, seconds: 0 };
    sessionStatsMap.set(s.projectId, {
      count: prev.count + 1,
      seconds: prev.seconds + (s.accumulatedSeconds || 0),
    });
  }

  function getGoalTitle(id: string): string {
    return goals?.find((g) => g.id === id)?.title ?? 'No linked goal';
  }

  function startEdit(project: Project) {
    setEditingId(project.id);
    setTitle(project.title);
    setGoalId(project.goalId);
    setDefinitionOfDone(project.definitionOfDone);
    setStatus(project.status);
    setShowForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setGoalId('');
    setDefinitionOfDone('');
    setStatus('active');
    setShowForm(false);
    setError(null);
  }

  async function handleQuickCreateGoal() {
    const trimmed = newGoalTitle.trim();
    if (!trimmed) {
      setError('Enter a goal title first.');
      return;
    }
    setError(null);
    try {
      const id = await createGoal({ title: trimmed, type: 'primary' });
      setGoalId(id);
      setNewGoalTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create goal.');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await updateProject(editingId, {
          title,
          goalId: selectedGoalId,
          definitionOfDone,
          status,
        });
      } else {
        await createProject({
          title,
          goalId: selectedGoalId,
          definitionOfDone,
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    }
  }

  const isFormOpen =
    showForm ||
    editingId !== null ||
    (projects !== undefined && projects.length === 0);

  function renderProjectCard(project: Project) {
    const taskCount = taskCountMap.get(project.id) ?? 0;
    const stats = sessionStatsMap.get(project.id) ?? { count: 0, seconds: 0 };
    const isClosed =
      project.status === 'completed' || project.status === 'archived';

    return (
      <div
        key={project.id}
        className={isClosed ? 'subject-card inactive' : 'subject-card'}
      >
        <div className="subject-card-head">
          <div className="subject-title-wrap">
            <span
              className={`project-status-dot ${project.status}`}
              aria-hidden="true"
            />
            <h4 className="subject-title">{project.title}</h4>
          </div>

          <div className="project-card-actions">
            <select
              aria-label={`Status for ${project.title}`}
              className="project-status-select"
              value={project.status}
              onChange={(e) =>
                setProjectStatus(project.id, e.target.value as ProjectStatus)
              }
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Done</option>
              <option value="archived">Archived</option>
            </select>

            <button
              type="button"
              className="subject-icon-btn"
              onClick={() => startEdit(project)}
              aria-label={`Edit ${project.title}`}
              title="Edit"
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>

        <div className="subject-badges">
          <span className="subject-chip">{getGoalTitle(project.goalId)}</span>
        </div>


        <p className="project-dod">
          <span className="project-dod-label">Done when:</span>{' '}
          {project.definitionOfDone}
        </p>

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
  }

  return (
    <div className="stack">
      <div className="subject-toolbar">
        <div>
          <h2 className="subject-heading">Projects ({openProjects.length})</h2>
          <p className="subject-sub">
            Shown in Add Task only when a Project category is selected.
          </p>
        </div>

        <div className="project-toolbar-right">
          <span
            className={
              activeProjects.length > 2
                ? 'subject-chip warning'
                : 'subject-chip'
            }
          >
            {activeProjects.length} / 2 active
          </span>

          {!isFormOpen && (
            <button
              type="button"
              className="btn-primary subject-add-toggle"
              onClick={() => setShowForm(true)}
            >
              <Plus size={15} /> New Project
            </button>
          )}
        </div>
      </div>

      {isFormOpen && (
        <form className="card stack-sm" onSubmit={handleSubmit}>
          <div className="plan-form-row">
            <div className="field plan-field-grow">

              <label htmlFor="project-title">
                {editingId ? 'Edit project' : 'Project name'}
              </label>
              <input
                id="project-title"
                className="input"
                placeholder="e.g. Cygnus, Chess Engine"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {activeGoals.length > 0 || selectedInactiveGoal ? (
              <div className="field plan-field-side">
                <label htmlFor="project-goal">Linked goal</label>
                <select
                  id="project-goal"
                  className="select"
                  value={selectedGoalId}
                  onChange={(e) => setGoalId(e.target.value)}
                >
                  {selectedInactiveGoal && (
                    <option value={selectedInactiveGoal.id}>
                      {selectedInactiveGoal.title} (Inactive)
                    </option>
                  )}
                  {activeGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="field plan-field-side">
                <label htmlFor="quick-goal-title">Create a goal first</label>
                <div className="project-quick-goal">
                  <input
                    id="quick-goal-title"
                    className="input"
                    placeholder="e.g. Software Engineering"
                    value={newGoalTitle}
                    onChange={(e) => setNewGoalTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleQuickCreateGoal();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ flexShrink: 0, padding: '8px 12px' }}
                    onClick={() => void handleQuickCreateGoal()}
                  >
                    Add Goal
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="project-dod">Definition of Done</label>
            <input
              id="project-dod"
              className="input"
              placeholder="e.g. Tests pass, APK tested on device, README updated."
              value={definitionOfDone}
              onChange={(e) => setDefinitionOfDone(e.target.value)}
            />
          </div>

          {editingId && (
            <div className="plan-importance-row">
              <label htmlFor="project-edit-status">Status</label>
              <select
                id="project-edit-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Done</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}

          {error && (
            <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.85rem' }}>
              {error}
            </p>
          )}

          <div className="row-wrap" style={{ gap: '8px' }}>
            <button type="submit" className="btn-primary">
              {editingId ? 'Save Changes' : 'Add Project'}
            </button>
            {(allProjects.length > 0 || editingId) && (
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {openProjects.length > 0 ? (
        <div className="subject-list">{openProjects.map(renderProjectCard)}</div>
      ) : (
        projects !== undefined &&
        allProjects.length > 0 && (
          <div
            className="card"
            style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}
          >
            No active or paused projects right now. Expand completed items below
            or add a new project.
          </div>
        )
      )}

      {closedProjects.length > 0 && (
        <div className="subject-inactive-block">
          <button
            type="button"
            className="subject-inactive-toggle"
            onClick={() => setShowClosed((prev) => !prev)}
          >
            <span>Completed &amp; archived ({closedProjects.length})</span>
            {showClosed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showClosed && (
            <div className="subject-list">
              {closedProjects.map(renderProjectCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}