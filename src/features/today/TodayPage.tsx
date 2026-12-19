import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Play,
  Plus,
  Trash2,
  Check,
  X,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { db } from '../../db/schema';
import type {
  ProjectStatus,
  TaskCategory,
  TodayCheckpoint,
  TodayEntry,
} from '../../domain/types';
import { suggestCheckpoints } from '../../services/aiService';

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

function appendUniqueCheckpoints(
  existing: TodayCheckpoint[],
  suggestions: string[]
): TodayCheckpoint[] {
  const seen = new Set(existing.map((cp) => cp.text.trim().toLowerCase()));
  const next = [...existing];
  for (const raw of suggestions) {
    const text = raw.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push({ id: crypto.randomUUID(), text, done: false });
  }
  return next;
}

export function TodayPage() {
  const navigate = useNavigate();

  const [todayMeta] = useState(() => {
    const now = new Date();
    return {
      key: format(now, 'yyyy-MM-dd'),
      label: format(now, 'dd MMM yyyy'),
    };
  });

  const categories = useLiveQuery(
    () => db.taskCategories.orderBy('createdAt').toArray(),
    []
  );
  const catalogTasks = useLiveQuery(
    () => db.catalogTasks.orderBy('createdAt').toArray(),
    []
  );
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const todayEntries = useLiveQuery(
    () =>
      db.todayEntries
        .where('date')
        .equals(todayMeta.key)
        .sortBy('createdAt'),
    [todayMeta.key]
  );

  // UI modes
  const [showWizard, setShowWizard] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [inlineCheckpointDraft, setInlineCheckpointDraft] = useState('');

  // 3-step slide-right wizard state (0 = Category, 1 = Task/Links, 2 = Checkpoints)
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [checkpointDraft, setCheckpointDraft] = useState('');
  const [checkpoints, setCheckpoints] = useState<TodayCheckpoint[]>([]);
  const [suggestingEntryId, setSuggestingEntryId] = useState<string | null>(
    null
  );
  const [suggestingWizard, setSuggestingWizard] = useState(false);
  const wizardRunRef = useRef(0);

  const categoryObjMap = new Map((categories ?? []).map((c) => [c.id, c]));
  const taskMap = new Map((catalogTasks ?? []).map((t) => [t.id, t]));
  const subjectMap = new Map((subjects ?? []).map((s) => [s.id, s.title]));
  const projectMap = new Map((projects ?? []).map((p) => [p.id, p.title]));

  const selectedCategory = categoryObjMap.get(selectedCategoryId);
  const showProjectField = isProjectCategory(selectedCategory);

  const activeSubjects = (subjects ?? []).filter((s) => s.active);
  const selectedInactiveSubject =
    selectedSubjectId &&
    !activeSubjects.some((s) => s.id === selectedSubjectId)
      ? (subjects ?? []).find((s) => s.id === selectedSubjectId)
      : undefined;

  const selectableProjects = (projects ?? [])
    .filter((p) => p.status === 'active' || p.status === 'paused')
    .sort((a, b) => PROJECT_STATUS_RANK[a.status] - PROJECT_STATUS_RANK[b.status]);

  const selectedOtherProject =
    selectedProjectId &&
    !selectableProjects.some((p) => p.id === selectedProjectId)
      ? (projects ?? []).find((p) => p.id === selectedProjectId)
      : undefined;

  const filteredTasks = (catalogTasks ?? []).filter(
    (t) => t.categoryId === selectedCategoryId
  );

  function openWizard() {
    cancelPendingWizardSuggestion();
    setDeleteMode(false);
    setStep(0);
    setSelectedCategoryId('');
    setSelectedTaskId('');
    setSelectedSubjectId('');
    setSelectedProjectId('');
    setCheckpointDraft('');
    setCheckpoints([]);
    setShowWizard(true);
  }

  function handleSaveCategory() {
    if (!selectedCategoryId) return;
    setSelectedTaskId('');
    setSelectedSubjectId('');
    setSelectedProjectId('');
    setStep(1);
  }

  function handleSelectTask(nextTaskId: string) {
    setSelectedTaskId(nextTaskId);
    const picked = taskMap.get(nextTaskId);
    setSelectedSubjectId(picked?.subjectId ?? '');
    setSelectedProjectId(showProjectField ? (picked?.projectId ?? '') : '');
  }

  function handleSaveTask() {
    if (!selectedTaskId) return;
    cancelPendingWizardSuggestion();
    setStep(2);
  }

  function handleAddCheckpoint(e: React.FormEvent) {
    e.preventDefault();
    const text = checkpointDraft.trim();
    if (!text) return;
    setCheckpoints((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text, done: false },
    ]);
    setCheckpointDraft('');
  }

  function handleToggleDraftCheckpoint(id: string) {
    setCheckpoints((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, done: !cp.done } : cp))
    );
  }

  function handleRemoveDraftCheckpoint(id: string) {
    setCheckpoints((prev) => prev.filter((cp) => cp.id !== id));
  }

  async function handleFinishWizard() {
    if (!selectedCategoryId || !selectedTaskId) return;
    cancelPendingWizardSuggestion();
    await db.todayEntries.add({
      id: crypto.randomUUID(),
      date: todayMeta.key,
      categoryId: selectedCategoryId,
      catalogTaskId: selectedTaskId,
      subjectId: selectedSubjectId || undefined,
      projectId:
        showProjectField && selectedProjectId ? selectedProjectId : undefined,
      checkpoints,
      createdAt: Date.now(),
    });
    setShowWizard(false);
    setStep(0);
  }

  async function handleDeleteEntry(id: string) {
    await db.todayEntries.delete(id);
    if (expandedEntryId === id) {
      setExpandedEntryId(null);
    }
  }

  async function handleToggleSavedCheckpoint(
    entry: TodayEntry,
    checkpointId: string
  ) {
    const updated = entry.checkpoints.map((cp) =>
      cp.id === checkpointId ? { ...cp, done: !cp.done } : cp
    );
    await db.todayEntries.update(entry.id, { checkpoints: updated });
  }

  async function handleRemoveSavedCheckpoint(
    entry: TodayEntry,
    checkpointId: string
  ) {
    const updated = entry.checkpoints.filter((cp) => cp.id !== checkpointId);
    await db.todayEntries.update(entry.id, { checkpoints: updated });
  }

  async function handleAddInlineCheckpoint(
    e: React.FormEvent,
    entry: TodayEntry
  ) {
    e.preventDefault();
    const text = inlineCheckpointDraft.trim();
    if (!text) return;
    const updated: TodayCheckpoint[] = [
      ...entry.checkpoints,
      { id: crypto.randomUUID(), text, done: false },
    ];
    await db.todayEntries.update(entry.id, { checkpoints: updated });
    setInlineCheckpointDraft('');
  }

  function cancelPendingWizardSuggestion() {
    wizardRunRef.current += 1;
    setSuggestingWizard(false);
  }

  async function handleSuggestForEntry(entry: TodayEntry) {
    if (suggestingEntryId !== null) return;
    const taskName = taskMap.get(entry.catalogTaskId)?.name ?? 'Task';
    const categoryName = categoryObjMap.get(entry.categoryId)?.name;
    setSuggestingEntryId(entry.id);
    try {
      const suggestions = await suggestCheckpoints(taskName, categoryName);
      const latest = await db.todayEntries.get(entry.id);
      if (!latest) return;
      const updated = appendUniqueCheckpoints(latest.checkpoints, suggestions);
      if (updated.length !== latest.checkpoints.length) {
        await db.todayEntries.update(entry.id, { checkpoints: updated });
      }
    } finally {
      setSuggestingEntryId(null);
    }
  }

  async function handleSuggestForWizard() {
    if (suggestingWizard || !selectedTaskId) return;
    const task = taskMap.get(selectedTaskId);
    if (!task) return;
    const categoryName = categoryObjMap.get(selectedCategoryId)?.name;
    const runId = ++wizardRunRef.current;
    setSuggestingWizard(true);
    try {
      const suggestions = await suggestCheckpoints(task.name, categoryName);
      if (wizardRunRef.current !== runId) return;
      setCheckpoints((prev) => appendUniqueCheckpoints(prev, suggestions));
    } finally {
      if (wizardRunRef.current === runId) {
        setSuggestingWizard(false);
      }
    }
  }

  function toggleExpand(entryId: string) {
    setExpandedEntryId((prev) => (prev === entryId ? null : entryId));
    setInlineCheckpointDraft('');
  }

  return (
    <section className="stack">
      {/* Top Date Banner */}
      <div className="today-date-banner">{todayMeta.label}</div>

      {/* Main Today Task List */}
      <div className="card stack-sm today-list-card">
        {(todayEntries ?? []).length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '20px 8px',
              color: 'var(--text-secondary)',
            }}
          >
            <p style={{ margin: '0 0 6px 0' }}>Nothing scheduled for today yet.</p>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Click <strong>Add New Task</strong> below to pick from your Plan catalog.
            </span>
          </div>
        ) : (
          (todayEntries ?? []).map((entry) => {
            const catName = categoryObjMap.get(entry.categoryId)?.name ?? 'Category';
            const taskObj = taskMap.get(entry.catalogTaskId);
            const taskName = taskObj?.name ?? 'Task';
            const effectiveSubjectId = entry.subjectId ?? taskObj?.subjectId;
            const effectiveProjectId = entry.projectId ?? taskObj?.projectId;
            const subjectTitle = effectiveSubjectId
              ? subjectMap.get(effectiveSubjectId)
              : undefined;
            const projectTitle = effectiveProjectId
              ? projectMap.get(effectiveProjectId)
              : undefined;

            const nextOpenCheckpoint = entry.checkpoints.find((cp) => !cp.done);
            const primaryLabel =
              nextOpenCheckpoint?.text ??
              entry.checkpoints[0]?.text ??
              taskName;

            const doneCount = entry.checkpoints.filter((cp) => cp.done).length;
            const totalCount = entry.checkpoints.length;
            const allDone = totalCount > 0 && doneCount === totalCount;
            const isExpanded = expandedEntryId === entry.id;

            return (
              <div key={entry.id} className="stack-sm" style={{ gap: '8px' }}>
                <div
                  className={`today-pill${allDone ? ' is-done' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => toggleExpand(entry.id)}
                >
                  <div className="today-card-head">
                    <strong
                      className={`today-card-title${allDone ? ' is-done' : ''}`}
                    >
                      {primaryLabel}
                    </strong>

                    <div
                      className="today-card-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {deleteMode ? (
                        <button
                          type="button"
                          className="btn-danger today-focus-btn"
                          onClick={() => handleDeleteEntry(entry.id)}
                        >
                          <Trash2 size={15} /> Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary today-focus-btn"
                          onClick={() =>
                            navigate('/focus', {
                              state: {
                                fromToday: {
                                  todayEntryId: entry.id,
                                  categoryName: catName,
                                  taskName,
                                  checkpoint: primaryLabel,
                                  subjectId: effectiveSubjectId,
                                  projectId: effectiveProjectId,
                                },
                              },
                            })
                          }
                        >
                          <Play size={14} /> Focus
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn-secondary today-expand-btn"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpand(entry.id)}
                        aria-label={
                          isExpanded
                            ? 'Collapse checkpoints'
                            : 'Expand checkpoints'
                        }
                      >
                        {isExpanded ? (
                          <ChevronUp size={16} />
                        ) : (
                          <ChevronDown size={16} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="today-pill-tags">
                    <span className="today-pill-badge subtle">{catName}</span>
                    <span className="today-pill-badge">{taskName}</span>
                    {projectTitle && (
                      <span className="today-pill-badge">{projectTitle}</span>
                    )}
                    {subjectTitle && (
                      <span className="today-pill-badge">{subjectTitle}</span>
                    )}
                  </div>

                  {totalCount > 0 && (
                    <div className="today-progress">
                      <span
                        className={`today-progress-label${allDone ? ' is-done' : ''}`}
                      >
                        {doneCount}/{totalCount}{' '}
                        {totalCount === 1 ? 'Checkpoint' : 'Checkpoints'}
                      </span>
                      <div className="today-segments" aria-hidden="true">
                        {Array.from({ length: totalCount }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`today-segment${idx < doneCount ? ' is-done' : ''}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Expandable Checkpoints Drawer */}
                {isExpanded && (
                  <div
                    className="stack-sm"
                    style={{
                      marginLeft: '4px',
                      marginRight: '4px',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      background: 'var(--eink-void)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {entry.checkpoints.length === 0 ? (
                      <span
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        No checkpoints yet. Add one below.
                      </span>
                    ) : (
                      entry.checkpoints.map((cp) => (
                        <div
                          key={cp.id}
                          className="row-between"
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: 'var(--eink-card)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleSavedCheckpoint(entry, cp.id)
                            }
                            style={{
                              background: 'none',
                              border: 'none',
                              color: cp.done
                                ? 'var(--text-muted)'
                                : 'var(--eink-ivory)',
                              textDecoration: cp.done ? 'line-through' : 'none',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '10px',
                              padding: 0,
                              fontSize: '0.92rem',
                              textAlign: 'left',
                              flex: 1,
                            }}
                          >
                            <span
                              style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '5px',
                                border: cp.done
                                  ? '1px solid var(--accent-olive)'
                                  : '1px solid var(--eink-stone-light)',
                                background: cp.done
                                  ? 'var(--accent-olive)'
                                  : 'transparent',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {cp.done && (
                                <Check size={12} color="var(--eink-void)" />
                              )}
                            </span>
                            {cp.text}
                          </button>

                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 7px' }}
                            onClick={() =>
                              handleRemoveSavedCheckpoint(entry, cp.id)
                            }
                            aria-label="Remove checkpoint"
                          >
                            <X size={13} color="var(--accent-brick)" />
                          </button>
                        </div>
                      ))
                    )}

                    <form
                      onSubmit={(e) => handleAddInlineCheckpoint(e, entry)}
                      className="row-wrap"
                      style={{ gap: '8px', marginTop: '4px' }}
                    >
                      <input
                        type="text"
                        placeholder="Add checkpoint..."
                        value={inlineCheckpointDraft}
                        onChange={(e) =>
                          setInlineCheckpointDraft(e.target.value)
                        }
                        style={{ flex: '1 1 180px', padding: '8px 12px' }}
                      />
                      <button
                        type="submit"
                        className="btn-secondary"
                        style={{ padding: '8px 14px' }}
                      >
                        <Plus size={14} /> Add
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '8px 12px' }}
                        disabled={suggestingEntryId !== null}
                        onClick={() => handleSuggestForEntry(entry)}
                      >
                        <Sparkles size={14} />{' '}
                        {suggestingEntryId === entry.id
                          ? 'Thinking...'
                          : 'Suggest'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Action Row: Add New Task / Delete Task */}
        <div className="today-footer-actions">
          <button type="button" className="btn-primary" onClick={openWizard}>
            <Plus size={16} /> Add New Task
          </button>

          <button
            type="button"
            className={deleteMode ? 'btn-danger active' : 'btn-secondary'}
            onClick={() => {
              setShowWizard(false);
              setDeleteMode((prev) => !prev);
            }}
          >
            <Trash2 size={15} /> {deleteMode ? 'Done Deleting' : 'Delete Task'}
          </button>
        </div>
      </div>

      {/* 3-Step Slide-Right Setup Flow */}
      {showWizard && (
        <div className="wizard-viewport">
          <div
            className="wizard-track"
            style={{ transform: `translateX(-${step * 100}%)` }}
          >
            {/* STEP 1: Task Category */}
            <div className="wizard-step stack-sm">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>1. Task Category</h3>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    cancelPendingWizardSuggestion();
                    setShowWizard(false);
                  }}
                >
                  <X size={15} /> Cancel
                </button>
              </div>

              {(categories ?? []).length === 0 ? (
                <div className="stack-sm">
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.9rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    No categories in Plan yet. Add your categories (Book,
                    Project, College, GATE) in Plan first.
                  </p>
                  <div>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => navigate('/plan?tab=catalog')}
                    >
                      Go to Plan
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                  >
                    <option value="">None</option>
                    {(categories ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="row-between" style={{ marginTop: '8px' }}>
                    <span
                      style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}
                    >
                      Step 1 of 3
                    </span>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={!selectedCategoryId}
                      onClick={handleSaveCategory}
                    >
                      Save
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* STEP 2: Name of Task + Subject + Conditional Project */}
            <div className="wizard-step stack-sm">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>
                  2. Task ({selectedCategory?.name ?? ''})
                </h3>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setStep(0)}
                >
                  <ArrowLeft size={15} /> Back
                </button>
              </div>

              {filteredTasks.length === 0 ? (
                <div className="stack-sm">
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.9rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    No tasks under this category yet. Add them in Plan.
                  </p>
                  <div>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => navigate('/plan?tab=catalog')}
                    >
                      Add Tasks in Plan
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="today-wizard-fields">
                    <div className="field">
                      <label htmlFor="today-task-select">Task</label>
                      <select
                        id="today-task-select"
                        value={selectedTaskId}
                        onChange={(e) => handleSelectTask(e.target.value)}
                      >
                        <option value="">Select Task...</option>
                        {filteredTasks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} (★ {t.importance}/5)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="today-subject-select">
                        Subject (Optional)
                      </label>
                      <select
                        id="today-subject-select"
                        value={selectedSubjectId}
                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                      >
                        <option value="">No subject linked</option>
                        {selectedInactiveSubject && (
                          <option value={selectedInactiveSubject.id}>
                            {selectedInactiveSubject.title} (Inactive)
                          </option>
                        )}
                        {activeSubjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {showProjectField && (
                      <div className="field">
                        <label htmlFor="today-project-select">
                          Project (Optional)
                        </label>
                        {selectableProjects.length > 0 || selectedOtherProject ? (
                          <select
                            id="today-project-select"
                            value={selectedProjectId}
                            onChange={(e) => setSelectedProjectId(e.target.value)}
                          >
                            <option value="">No project linked</option>
                            {selectedOtherProject && (
                              <option value={selectedOtherProject.id}>
                                {selectedOtherProject.title} (
                                {selectedOtherProject.status})
                              </option>
                            )}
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
                            <Link
                              to="/plan?tab=projects"
                              className="plan-inline-link"
                            >
                              Add one in Projects
                            </Link>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="row-between" style={{ marginTop: '8px' }}>
                    <span
                      style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}
                    >
                      Step 2 of 3
                    </span>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={!selectedTaskId}
                      onClick={handleSaveTask}
                    >
                      Save
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* STEP 3: Checkpoint */}
            <div className="wizard-step stack-sm">
              <div className="row-between">
                <h3 style={{ margin: 0 }}>3. Checkpoint</h3>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    cancelPendingWizardSuggestion();
                    setStep(1);
                  }}
                >
                  <ArrowLeft size={15} /> Back
                </button>
              </div>

              <form
                onSubmit={handleAddCheckpoint}
                className="row-wrap"
                style={{ gap: '8px' }}
              >
                <input
                  type="text"
                  placeholder="e.g. Read Chap 1, Finish Today..."
                  value={checkpointDraft}
                  onChange={(e) => setCheckpointDraft(e.target.value)}
                  style={{ flex: '1 1 200px' }}
                />
                <button type="submit" className="btn-secondary">
                  <Plus size={15} /> Add
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  disabled={suggestingWizard || !selectedTaskId}
                  onClick={handleSuggestForWizard}
                >
                  <Sparkles size={15} />{' '}
                  {suggestingWizard ? 'Thinking...' : 'Suggest'}
                </button>
              </form>

              {checkpoints.length > 0 && (
                <div className="stack-sm" style={{ marginTop: '6px' }}>
                  {checkpoints.map((cp) => (
                    <div
                      key={cp.id}
                      className="row-between"
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: 'var(--bg-subtle)',
                      }}
                    >
                      <span
                        style={{
                          textDecoration: cp.done ? 'line-through' : 'none',
                          color: cp.done
                            ? 'var(--text-muted)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {cp.text}
                      </span>

                      <div className="row-wrap" style={{ gap: '6px' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px' }}
                          onClick={() => handleToggleDraftCheckpoint(cp.id)}
                          aria-label="Toggle checkpoint"
                        >
                          <Check size={14} color="var(--accent-olive)" />
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px' }}
                          onClick={() => handleRemoveDraftCheckpoint(cp.id)}
                          aria-label="Remove checkpoint"
                        >
                          <X size={14} color="var(--accent-brick)" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="row-between" style={{ marginTop: '10px' }}>
                <span
                  style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}
                >
                  Step 3 of 3
                </span>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleFinishWizard}
                >
                  Save to Today
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}