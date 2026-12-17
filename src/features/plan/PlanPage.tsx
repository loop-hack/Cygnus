import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { GoalsSection } from './GoalsSection';
import { SubjectsSection } from './SubjectsSection';
import { ProjectsSection } from './ProjectsSection';
import { TasksSection } from './TasksSection';
import { TaskCatalogSection } from './TaskCatalogSection';

type PlanTab = 'catalog' | 'goals_subjects' | 'projects_tasks';

export function PlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as PlanTab | null;
  const tab: PlanTab =
    tabParam === 'goals_subjects' || tabParam === 'projects_tasks' || tabParam === 'catalog'
      ? tabParam
      : 'catalog';

  function setTab(next: PlanTab) {
    setSearchParams({ tab: next });
  }

  return (
    <section>
      <PageHeader
        title="Plan"
        subtitle="Manage task categories, importance, end goals, subjects, and projects."
      />

      <div className="tabs">
        <button
          type="button"
          className={tab === 'catalog' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('catalog')}
        >
          Categories & Tasks
        </button>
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

      {tab === 'catalog' && <TaskCatalogSection />}

      {tab === 'goals_subjects' && (
        <div className="stack">
          <GoalsSection />
          <SubjectsSection />
        </div>
      )}

      {tab === 'projects_tasks' && (
        <div className="stack">
          <ProjectsSection />
          <TasksSection />
        </div>
      )}
    </section>
  );
}