import { useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import {
  calculateEvidenceStreak,
  calculateWalletBalance,
  XP_PER_DOLLAR,
} from '../../domain/rewards';
import type { IdeaStatus } from '../../domain/types';
import { PageHeader } from '../../components/PageHeader';

type MoreTab = 'rewards' | 'inbox' | 'backup_coach';

export function MorePage() {
  const [tab, setTab] = useState<MoreTab>('rewards');

  const ledger = useLiveQuery(
    () => db.ledger.orderBy('createdAt').reverse().toArray(),
    []
  );
  const rewards = useLiveQuery(() => db.rewards.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const evidence = useLiveQuery(() => db.evidence.toArray(), []);
  const ideas = useLiveQuery(
    () => db.ideas.orderBy('capturedAt').reverse().toArray(),
    []
  );

  // Reward form
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardCost, setRewardCost] = useState('5');
  const [rewardCategory, setRewardCategory] = useState('Desk Setup');

  // Idea form
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaCategory, setIdeaCategory] = useState('Exploration');
  const [ideaNotes, setIdeaNotes] = useState('');

  const { xpBalance, virtualDollars } = calculateWalletBalance(ledger ?? []);
  const streak = calculateEvidenceStreak(sessions ?? [], evidence ?? []);

  async function handleAddReward(e: FormEvent) {
    e.preventDefault();
    const title = rewardTitle.trim();
    const cost = Math.max(1, Number(rewardCost) || 1);
    if (!title) return;

    await db.rewards.add({
      id: crypto.randomUUID(),
      title,
      cost,
      category: rewardCategory.trim() || 'Wishlist',
      unlocked: false,
      createdAt: Date.now(),
    });
    setRewardTitle('');
  }

  async function handleUnlockReward(id: string, title: string, costDollars: number) {
    const xpCost = Math.round(costDollars * XP_PER_DOLLAR);
    if (xpBalance < xpCost) return;

    await db.transaction('rw', [db.rewards, db.ledger], async () => {
      await db.rewards.update(id, { unlocked: true });
      await db.ledger.add({
        id: crypto.randomUUID(),
        delta: -xpCost,
        reason: `Unlocked reward: ${title}`,
        rewardId: id,
        createdAt: Date.now(),
      });
    });
  }

  async function handleAddIdea(e: FormEvent) {
    e.preventDefault();
    const title = ideaTitle.trim();
    if (!title) return;

    await db.ideas.add({
      id: crypto.randomUUID(),
      title,
      category: ideaCategory.trim() || 'Exploration',
      capturedAt: Date.now(),
      status: 'inbox',
      notes: ideaNotes.trim() || undefined,
    });
    setIdeaTitle('');
    setIdeaNotes('');
  }

    const startOfTodayMs = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
    }, []);
    const todayNetXp = (ledger ?? [])
    .filter((entry) => entry.createdAt >= startOfTodayMs)
    .reduce((sum, entry) => sum + entry.delta, 0);


  async function handleResetTodayXp() {
    if (todayNetXp <= 0) return;
    await db.ledger.add({
      id: crypto.randomUUID(),
      delta: -todayNetXp,
      reason: "Manual correction: reset today's XP",
      createdAt: Date.now(),
    });
  }


  return (
    <section>
      <PageHeader
        title="More"
        subtitle="Rewards wallet, curiosity inbox, rules-based coach, and JSON backups."
      />

      <div className="tabs">
        <button
          type="button"
          className={tab === 'rewards' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('rewards')}
        >
          Rewards
        </button>
        <button
          type="button"
          className={tab === 'inbox' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('inbox')}
        >
          Idea Inbox
        </button>
        <button
          type="button"
          className={tab === 'backup_coach' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('backup_coach')}
        >
          Coach & Backup
        </button>
      </div>

      {tab === 'rewards' && (
        <div className="stack">
          <div className="row-wrap">
            <div className="card stack-sm" style={{ flex: '1 1 140px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Focus XP
              </span>
              <strong style={{ fontSize: '1.6rem' }}>{xpBalance} XP</strong>
            </div>
            <div className="card stack-sm" style={{ flex: '1 1 140px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Maker Wallet
              </span>
              <strong style={{ fontSize: '1.6rem', color: 'var(--success)' }}>
                ${virtualDollars.toFixed(2)}
              </strong>
            </div>
            <div className="card stack-sm" style={{ flex: '1 1 140px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Evidence Streak
              </span>
              <strong style={{ fontSize: '1.6rem' }}>{streak} day(s)</strong>
            </div>
          </div>

          <form className="card stack-sm" onSubmit={handleAddReward}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Add Wishlist Reward</h2>
            <div className="row-wrap">
              <div className="field" style={{ flex: '2 1 180px' }}>
                <label htmlFor="reward-title">Item</label>
                <input
                  id="reward-title"
                  className="input"
                  placeholder="e.g., Mechanical keyboard keycaps, Electronics kit"
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                />
              </div>
              <div className="field" style={{ flex: '1 1 100px' }}>
                <label htmlFor="reward-cost">Cost ($)</label>
                <input
                  id="reward-cost"
                  type="number"
                  min={1}
                  className="input"
                  value={rewardCost}
                  onChange={(e) => setRewardCost(e.target.value)}
                />
              </div>
              <div className="field" style={{ flex: '1 1 120px' }}>
                <label htmlFor="reward-cat">Category</label>
                <input
                  id="reward-cat"
                  className="input"
                  value={rewardCategory}
                  onChange={(e) => setRewardCategory(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" className="btn-primary">
              Add Reward
            </button>
          </form>

          <div className="stack-sm">
            {rewards?.map((r) => {
              const canUnlock = !r.unlocked && virtualDollars >= r.cost;
              return (
                <div key={r.id} className="card row-between">
                  <div className="stack-sm" style={{ gap: '4px' }}>
                    <div className="row-wrap">
                      <strong>{r.title}</strong>
                      <span className="badge">{r.category}</span>
                      {r.unlocked && (
                        <span className="badge badge-primary">Unlocked</span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Target: ${r.cost.toFixed(2)} ({r.cost * XP_PER_DOLLAR} XP)
                    </span>
                  </div>

                  <div className="row-wrap">
                    {!r.unlocked && (
                      <button
                        type="button"
                        className={canUnlock ? 'btn-primary' : 'btn-secondary'}
                        disabled={!canUnlock}
                        onClick={() => handleUnlockReward(r.id, r.title, r.cost)}
                      >
                        {canUnlock ? 'Unlock' : 'Locked'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => db.rewards.delete(r.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="stack-sm">
            <div className="row-between">
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>XP Ledger</h2>
              <button
                type="button"
                className="btn-secondary"
                disabled={todayNetXp <= 0}
                onClick={handleResetTodayXp}
              >
                Reset Today&apos;s XP ({todayNetXp > 0 ? `-${todayNetXp}` : '0'})
              </button>
            </div>
            {ledger?.slice(0, 10).map((entry) => (
              <div key={entry.id} className="card row-between">
                <span>{entry.reason}</span>
                <strong
                  style={{
                    color: entry.delta >= 0 ? 'var(--success)' : 'var(--warning)',
                  }}
                >
                  {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} XP
                </strong>
              </div>
            ))}
          </div>

        </div>
      )}

      {tab === 'inbox' && (
        <div className="stack">
          <form className="card stack-sm" onSubmit={handleAddIdea}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
              Capture Curiosity (Keep Today Focused)
            </h2>
            <div className="row-wrap">
              <div className="field" style={{ flex: '2 1 180px' }}>
                <label htmlFor="idea-title">New topic / project idea</label>
                <input
                  id="idea-title"
                  className="input"
                  placeholder="e.g., Build a Rust raytracer, Study neuroscience paper"
                  value={ideaTitle}
                  onChange={(e) => setIdeaTitle(e.target.value)}
                />
              </div>
              <div className="field" style={{ flex: '1 1 130px' }}>
                <label htmlFor="idea-cat">Category</label>
                <input
                  id="idea-cat"
                  className="input"
                  value={ideaCategory}
                  onChange={(e) => setIdeaCategory(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="idea-notes">Why it's interesting (optional)</label>
              <input
                id="idea-notes"
                className="input"
                value={ideaNotes}
                onChange={(e) => setIdeaNotes(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary">
              Save to Inbox
            </button>
          </form>

          {ideas?.map((idea) => (
            <div key={idea.id} className="card row-between">
              <div className="stack-sm" style={{ gap: '4px' }}>
                <div className="row-wrap">
                  <strong>{idea.title}</strong>
                  <span className="badge">{idea.category}</span>
                  <span className="badge badge-primary">{idea.status}</span>
                </div>
                {idea.notes && (
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {idea.notes}
                  </span>
                )}
              </div>

              <div className="row-wrap">
                <select
                  aria-label={`Status for ${idea.title}`}
                  className="select"
                  style={{ width: '115px', minHeight: '34px' }}
                  value={idea.status}
                  onChange={(e) =>
                    db.ideas.update(idea.id, {
                      status: e.target.value as IdeaStatus,
                    })
                  }
                >
                  <option value="inbox">inbox</option>
                  <option value="deferred">deferred</option>
                  <option value="promoted">promoted</option>
                  <option value="rejected">rejected</option>
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => db.ideas.delete(idea.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'backup_coach' && (
        <div className="card">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Rules-based Coach and JSON Export/Import are coming in Day 3!
          </p>
        </div>
      )}
    </section>
  );
}