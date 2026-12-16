import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Project, ProjectStatus } from '../../domain/types';
import { createProject, setProjectStatus, updateProject } from './planService';

export function ProjectsSection() {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);

  const activeGoals = goals?.filter((g) => g.active) ?? [];
  const activeProjects = projects?.filter((p) => p.status === 'active') ?? [];

  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState('');
  const [definitionOfDone, setDefinitionOfDone] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedGoalId = goalId || activeGoals[0]?.id || '';

  function getGoalTitle(id: string): string {
    return goals?.find((g) => g.id === id)?.title ?? 'Unknown goal';
  }

  function startEdit(project: Project) {
    setEditingId(project.id);
    setTitle(project.title);
    setGoalId(project.goalId);
    setDefinitionOfDone(project.definitionOfDone);
    setStatus(project.status);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setGoalId('');
    setDefinitionOfDone('');
    setStatus('active');
    setError(null);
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

  return (
    <div className="stack">
      <div className="row-between">
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Projects</h2>
        <span
          className={
            activeProjects.length > 2 ? 'badge badge-warning' : 'badge'
          }
        >
          {activeProjects.length} / 2 active limit
        </span>
      </div>

      <form className="card stack-sm" onSubmit={handleSubmit}>
        <div className="row-wrap">
          <div className="field" style={{ flex: '2 1 180px' }}>
            <label htmlFor="project-title">
              {editingId ? 'Edit project' : 'New project'}
            </label>
            <input
              id="project-title"
              className="input"
              placeholder="e.g., Implement mini neural net"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field" style={{ flex: '1 1 180px' }}>
            <label htmlFor="project-goal">Linked goal</label>
            <select
              id="project-goal"
              className="select"
              value={selectedGoalId}
              onChange={(e) => setGoalId(e.target.value)}
            >
              {activeGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="project-dod">Definition of Done (observable outcome)</label>
          <input
            id="project-dod"
            className="input"
            placeholder="e.g., Passes tests, demoed on localhost, README updated."
            value={definitionOfDone}
            onChange={(e) => setDefinitionOfDone(e.target.value)}
          />
        </div>

        {error && (
          <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.85rem' }}>
            {error}
          </p>
        )}

        <div className="row-wrap">
          <button type="submit" className="btn-primary">
            {editingId ? 'Save Project' : 'Add Project'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="stack-sm">
        {projects?.map((project) => (
          <div key={project.id} className="card stack-sm">
            <div className="row-between">
              <div className="row-wrap">
                <strong>{project.title}</strong>
                <span className="badge badge-primary">
                  {getGoalTitle(project.goalId)}
                </span>
              </div>

              <div className="row-wrap">
                <select
                  aria-label={`Status for ${project.title}`}
                  className="select"
                  style={{ width: '125px', minHeight: '34px' }}
                  value={project.status}
                  onChange={(e) =>
                    setProjectStatus(
                      project.id,
                      e.target.value as ProjectStatus
                    )
                  }
                >
                  <option value="active">active</option>
                  <option value="paused">paused</option>
                  <option value="completed">completed</option>
                  <option value="archived">archived</option>
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => startEdit(project)}
                >
                  Edit
                </button>
              </div>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
              }}
            >
              Done when: {project.definitionOfDone}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}