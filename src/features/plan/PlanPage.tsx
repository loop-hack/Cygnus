import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { SubjectsSection } from './SubjectsSection';
import { TaskCatalogSection } from './TaskCatalogSection';

type PlanTab = 'catalog' | 'subjects';

export function PlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: PlanTab = tabParam === 'subjects' ? 'subjects' : 'catalog';

  function setTab(next: PlanTab) {
    setSearchParams({ tab: next });
  }

  return (
    <section>
      <PageHeader
        title="Plan"
        subtitle="Manage your categories, tasks, importance, and end goals."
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
          className={tab === 'subjects' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('subjects')}
        >
          Subjects
        </button>
      </div>

      {tab === 'catalog' ? <TaskCatalogSection /> : <SubjectsSection />}
    </section>
  );
}