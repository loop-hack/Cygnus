import { describe, expect, it } from 'vitest';
import {
  applyAbandon,
  applyFinish,
  applyPause,
  applyResume,
  calculateElapsedSeconds,
  createRunningSession,
  formatDuration,
} from './timer';

describe('focus timer state machine', () => {
  it('excludes paused duration from elapsed seconds', () => {
    const t0 = 1_000_000;
    const s0 = createRunningSession(
      { subjectId: 'sub-1', sessionType: 'coding' },
      t0
    );

    // Run for 120 seconds, then pause
    const tPause = t0 + 120_000;
    const sPaused = applyPause(s0, tPause);
    expect(sPaused.status).toBe('paused');
    expect(sPaused.accumulatedSeconds).toBe(120);

    // Wait 5 minutes while paused — elapsed must stay 120s
    const tResume = tPause + 300_000;
    expect(calculateElapsedSeconds(sPaused, tResume)).toBe(120);

    // Resume and run for 30 more seconds, then finish
    const sResumed = applyResume(sPaused, tResume);
    const tFinish = tResume + 30_000;
    const sDone = applyFinish(sResumed, tFinish, 'Implemented binary search');

    expect(sDone.status).toBe('completed');
    expect(sDone.accumulatedSeconds).toBe(150);
    expect(sDone.note).toBe('Implemented binary search');
  });

  it('recovers accurate elapsed time across a simulated page reload', () => {
    const t0 = 5_000_000;
    const s0 = createRunningSession(
      { subjectId: 'sub-1', sessionType: 'reading' },
      t0
    );

    // User reloads 45 seconds later — no interval was running
    expect(calculateElapsedSeconds(s0, t0 + 45_000)).toBe(45);
  });

  it('prevents invalid state transitions and supports abandon', () => {
    const s0 = createRunningSession(
      { subjectId: 'sub-1', sessionType: 'project' },
      1000
    );
    const abandoned = applyAbandon(s0, 11_000);
    expect(abandoned.status).toBe('abandoned');
    expect(abandoned.accumulatedSeconds).toBe(10);
    expect(() => applyPause(abandoned, 12_000)).toThrow();
  });

  it('formats durations cleanly', () => {
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3665)).toBe('1:01:05');
  });
});