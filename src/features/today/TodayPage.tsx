import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { db } from '../../db/schema';
import { formatMinutesOrHours } from '../../domain/analytics';
import { calculateEvidenceStreak, calculateWalletBalance } from '../../domain/rewards';
import { PageHeader } from '../../components/PageHeader';

export function TodayPage() {
  const navigate = useNavigate();

  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const evidence = useLiveQuery(() => db.evidence.toArray(), []);
  const ledger = useLiveQuery(() => db.ledger.toArray(), []);

  const primaryGoal = goals?.find((g) => g.active && g.type === 'primary');
  const activeSession = sessions?.find(
    (s) => s.status === 'running' || s.status === 'paused'
  );
  const openTasks =
    tasks?.filter((t) => t.status === 'todo' || t.status === 'in_progress') ??
    [];
  const priorityTasks = openTasks
    .filter((t) => t.dailyPriority === 'must_do' || t.dailyPriority === 'optional')
    .slice(0, 3);

  const totalCompletedSeconds = (sessions ?? [])
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.accumulatedSeconds, 0);

  const { xpBalance, virtualDollars } = calculateWalletBalance(ledger ?? []);
  const streak = calculateEvidenceStreak(sessions ?? [], evidence ?? []);

  return (
    <section className="stack">
      <PageHeader
        title="Today"
        subtitle="One primary direction, one next action, and visible proof."
      />

      {/* Top: Primary Goal & Start Focus */}
      <div className="card row-between">
        <div className="stack-sm" style={{ gap: '4px' }}>
          <span className="badge badge-primary">Primary Goal</span>
          <strong style={{ fontSize: '1.05rem' }}>
            {primaryGoal?.title ?? 'Set a primary goal in Plan'}
          </strong>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => navigate('/focus')}
        >
          <Play size={16} />
          {activeSession ? 'Resume Active Timer' : 'Start Focus'}
        </button>
      </div>

      {/* Middle: Today's Priorities */}
      <div className="stack-sm">
        <div className="row-between">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Today's Queue</h2>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/plan')}
          >
            Manage in Plan
          </button>
        </div>

        {priorityTasks.length === 0 ? (
          <div className="card">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No tasks tagged as Must-do or Optional yet. Tag up to 3 in Plan → Projects & Tasks.
            </p>
          </div>
        ) : (
          priorityTasks.map((t) => (
            <div key={t.id} className="card row-between">
              <div className="stack-sm" style={{ gap: '4px' }}>
                <div className="row-wrap">
                  <strong>{t.title}</strong>
                  {t.dailyPriority === 'must_do' && (
                    <span className="badge badge-warning">Must-do</span>
                  )}
                  {t.dailyPriority === 'optional' && (
                    <span className="badge">Optional</span>
                  )}
                </div>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Done when: {t.definitionOfDone}
                </span>
              </div>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigate('/focus')}
              >
                Focus
              </button>
            </div>
          ))
        )}
      </div>

      {/* Bottom: Summary Metrics */}
      <div className="row-wrap">
        <div className="card stack-sm" style={{ flex: '1 1 150px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Total Focused
          </span>
          <strong style={{ fontSize: '1.35rem' }}>
            {formatMinutesOrHours(totalCompletedSeconds)}
          </strong>
        </div>
        <div className="card stack-sm" style={{ flex: '1 1 150px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Evidence Streak
          </span>
          <strong style={{ fontSize: '1.35rem' }}>{streak} day(s)</strong>
        </div>
        <div className="card stack-sm" style={{ flex: '1 1 150px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Wallet
          </span>
          <strong style={{ fontSize: '1.35rem', color: 'var(--success)' }}>
            {xpBalance} XP (${virtualDollars.toFixed(2)})
          </strong>
        </div>
      </div>
    </section>
  );
}