import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { ProjectsSection } from './ProjectsSection';
import { SubjectsSection } from './SubjectsSection';
import { TaskCatalogSection } from './TaskCatalogSection';

type PlanTab = 'catalog' | 'subjects' | 'projects';

export function PlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: PlanTab =
    tabParam === 'subjects'
      ? 'subjects'
      : tabParam === 'projects'
        ? 'projects'
        : 'catalog';

  function setTab(next: PlanTab) {
    setSearchParams({ tab: next });
  }

  return (
    <section>
      <PageHeader
        title="Plan"
        subtitle="Manage tasks, subjects, active projects, and goals."
      />

      <div className="tabs">
        <button
          type="button"
          className={tab === 'catalog' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('catalog')}
        >
          Tasks
        </button>
        <button
          type="button"
          className={tab === 'subjects' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('subjects')}
        >
          Subjects
        </button>
        <button
          type="button"
          className={tab === 'projects' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('projects')}
        >
          Projects
        </button>
      </div>

      {tab === 'catalog' ? (
        <TaskCatalogSection />
      ) : tab === 'subjects' ? (
        <SubjectsSection />
      ) : (
        <ProjectsSection />
      )}
    </section>
  );
}