import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { DailyPriority, Task, TaskStatus } from '../../domain/types';
import { createTask, setTaskStatus, updateTask } from './planService';

const DOD_TEMPLATES = [
  {
    label: 'Project milestone',
    text: 'Implement behavior, run test/demo, and attach commit or screenshot.',
  },
  {
    label: 'Algorithm',
    text: 'Solve without looking at solution, record complexity, and test edge cases.',
  },
  {
    label: 'Book chapter',
    text: 'Write 5-10 sentence explanation in own words and answer 3-5 checks.',
  },
  {
    label: 'Course lecture',
    text: 'Write core idea from memory and complete the supplied exercise.',
  },
];

export function TasksSection() {
  const tasks = useLiveQuery(() => db.tasks.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);

  const activeProjects = projects?.filter((p) => p.status === 'active') ?? [];
  const activeSubjects = subjects?.filter((s) => s.active) ?? [];

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [definitionOfDone, setDefinitionOfDone] = useState('');
  const [dailyPriority, setDailyPriority] = useState<DailyPriority>(null);
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedProjectId = projectId || activeProjects[0]?.id || '';
  const selectedSubjectId = subjectId || activeSubjects[0]?.id || '';

  function getProjectTitle(id: string): string {
    return projects?.find((p) => p.id === id)?.title ?? 'Unknown project';
  }

  function getSubjectTitle(id: string): string {
    return subjects?.find((s) => s.id === id)?.title ?? 'Unknown subject';
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setTitle(task.title);
    setProjectId(task.projectId);
    setSubjectId(task.subjectId);
    setDefinitionOfDone(task.definitionOfDone);
    setDailyPriority(task.dailyPriority);
    setStatus(task.status);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setProjectId('');
    setSubjectId('');
    setDefinitionOfDone('');
    setDailyPriority(null);
    setStatus('todo');
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await updateTask(editingId, {
          title,
          projectId: selectedProjectId,
          subjectId: selectedSubjectId,
          definitionOfDone,
          dailyPriority,
          status,
        });
      } else {
        await createTask({
          title,
          projectId: selectedProjectId,
          subjectId: selectedSubjectId,
          definitionOfDone,
          dailyPriority,
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task.');
    }
  }

  return (
    <div className="stack">
      <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
        Tasks (25–60 min Next Actions)
      </h2>

      <form className="card stack-sm" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="task-title">
            {editingId ? 'Edit task' : 'New next action'}
          </label>
          <input
            id="task-title"
            className="input"
            placeholder="e.g., Implement binary search with edge-case tests"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="row-wrap">
          <div className="field" style={{ flex: '1 1 150px' }}>
            <label htmlFor="task-project">Project</label>
            <select
              id="task-project"
              className="select"
              value={selectedProjectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ flex: '1 1 150px' }}>
            <label htmlFor="task-subject">Subject</label>
            <select
              id="task-subject"
              className="select"
              value={selectedSubjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ flex: '1 1 130px' }}>
            <label htmlFor="task-priority">Today priority</label>
            <select
              id="task-priority"
              className="select"
              value={dailyPriority ?? ''}
              onChange={(e) =>
                setDailyPriority(
                  (e.target.value || null) as DailyPriority
                )
              }
            >
              <option value="">Backlog</option>
              <option value="must_do">Must-do (1 max)</option>
              <option value="optional">Optional (2 max)</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="task-dod">Definition of Done</label>
          <div className="row-wrap" style={{ marginBottom: '4px' }}>
            {DOD_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                className="btn-secondary"
                style={{ minHeight: '28px', fontSize: '0.75rem' }}
                onClick={() => setDefinitionOfDone(tpl.text)}
              >
                + {tpl.label}
              </button>
            ))}
          </div>
          <input
            id="task-dod"
            className="input"
            placeholder="What concrete proof finishes this task?"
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
            {editingId ? 'Save Task' : 'Add Task'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="stack-sm">
        {tasks?.map((task) => (
          <div key={task.id} className="card stack-sm">
            <div className="row-between">
              <div className="row-wrap">
                <strong
                  style={{
                    textDecoration:
                      task.status === 'done' ? 'line-through' : 'none',
                    opacity: task.status === 'done' ? 0.65 : 1,
                  }}
                >
                  {task.title}
                </strong>
                <span className="badge badge-primary">
                  {getSubjectTitle(task.subjectId)}
                </span>
                <span className="badge">{getProjectTitle(task.projectId)}</span>
                {task.dailyPriority === 'must_do' && (
                  <span className="badge badge-warning">Must-do</span>
                )}
                {task.dailyPriority === 'optional' && (
                  <span className="badge">Optional</span>
                )}
              </div>

              <div className="row-wrap">
                <select
                  aria-label={`Status for ${task.title}`}
                  className="select"
                  style={{ width: '125px', minHeight: '34px' }}
                  value={task.status}
                  onChange={(e) =>
                    setTaskStatus(task.id, e.target.value as TaskStatus)
                  }
                >
                  <option value="todo">todo</option>
                  <option value="in_progress">in_progress</option>
                  <option value="done">done</option>
                  <option value="deferred">deferred</option>
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => startEdit(task)}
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
              Done when: {task.definitionOfDone}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}