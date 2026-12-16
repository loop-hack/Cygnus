import { useState } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { GoalsSection } from './GoalsSection';
import { SubjectsSection } from './SubjectsSection';
import { ProjectsSection } from './ProjectsSection';
import { TasksSection } from './TasksSection';

type PlanTab = 'goals_subjects' | 'projects_tasks';

export function PlanPage() {
  const [tab, setTab] = useState<PlanTab>('goals_subjects');

  return (
    <section>
      <PageHeader
        title="Plan"
        subtitle="Define your active goals, subject weights, projects, and next actions."
      />

      <div className="tabs">
        <button
          type="button"
          className={tab === 'goals_subjects' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('goals_subjects')}
        >
          Goals & Subjects
        </button>
        <button
          type="button"
          className={tab === 'projects_tasks' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('projects_tasks')}
        >
          Projects & Tasks
        </button>
      </div>

      {tab === 'goals_subjects' ? (
        <div className="stack">
          <GoalsSection />
          <SubjectsSection />
        </div>
      ) : (
        <div className="stack">
          <ProjectsSection />
          <TasksSection />
        </div>
      )}
    </section>
  );
}