import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  addDays,
  format,
  startOfDay,
  startOfWeek,
  subWeeks,
} from 'date-fns';
import { Check, Clock, X } from 'lucide-react';
import { db } from '../../db/schema';
import type { Session, SessionType } from '../../domain/types';

const WEEKS_TO_SHOW = 52;

const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  coding: 'Coding',
  reading: 'Reading',
  problem_solving: 'Problem Solving',
  revision: 'Revision',
  research: 'Research',
  project: 'Project',
};

interface CompletedCheckpointDetail {
  id: string;
  text: string;
  taskName: string;
  categoryName: string;
  subjectTitle?: string;
  projectTitle?: string;
}

interface DayActivity {
  sessions: Session[];
  focusSeconds: number;
  doneCheckpoints: number;
  totalCheckpoints: number;
  checkpointItems: CompletedCheckpointDetail[];
  level: 0 | 1 | 2 | 3 | 4;
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m';
  if (totalSeconds < 60) return '< 1m';
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getActivityLevel(
  focusSeconds: number,
  doneCheckpoints: number
): 0 | 1 | 2 | 3 | 4 {
  if (focusSeconds <= 0 && doneCheckpoints === 0) return 0;
  const score = focusSeconds / 60 + doneCheckpoints * 15;
  if (score < 30) return 1;
  if (score < 60) return 2;
  if (score < 120) return 3;
  return 4;
}

export function ActivityCalendar() {
  const [today] = useState(() => startOfDay(new Date()));
  const todayKey = format(today, 'yyyy-MM-dd');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(
    todayKey
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const todayEntries = useLiveQuery(() => db.todayEntries.toArray(), []);
  const catalogTasks = useLiveQuery(() => db.catalogTasks.toArray(), []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const categories = useLiveQuery(() => db.taskCategories.toArray(), []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, []);

  const { weeks, monthLabels, dateKeySet } = useMemo(() => {
    const currentWeekStart = startOfWeek(today, { weekStartsOn: 0 });
    const firstWeekStart = subWeeks(currentWeekStart, WEEKS_TO_SHOW - 1);

    const builtWeeks: Date[][] = [];
    const keys = new Set<string>();

    for (let w = 0; w < WEEKS_TO_SHOW; w += 1) {
      const weekStart = addDays(firstWeekStart, w * 7);
      const weekDays: Date[] = [];
      for (let d = 0; d < 7; d += 1) {
        const day = addDays(weekStart, d);
        weekDays.push(day);
        if (day <= today) {
          keys.add(format(day, 'yyyy-MM-dd'));
        }
      }
      builtWeeks.push(weekDays);
    }

    let lastLabelIdx = -3;
    const labels = builtWeeks.map((week, idx) => {
      const firstOfMonth = week.find((d) => d.getDate() === 1 && d <= today);
      if (firstOfMonth && idx - lastLabelIdx >= 2) {
        lastLabelIdx = idx;
        return format(firstOfMonth, 'MMM');
      }
      if (idx === 0 && week[0].getDate() <= 14) {
        lastLabelIdx = 0;
        return format(week[0], 'MMM');
      }
      return '';
    });

    return { weeks: builtWeeks, monthLabels: labels, dateKeySet: keys };
  }, [today]);

  const lookupMaps = useMemo(() => {
    return {
      subjectMap: new Map((subjects ?? []).map((s) => [s.id, s.title])),
      projectMap: new Map((projects ?? []).map((p) => [p.id, p.title])),
      taskMap: new Map((catalogTasks ?? []).map((t) => [t.id, t])),
      categoryMap: new Map((categories ?? []).map((c) => [c.id, c.name])),
    };
  }, [subjects, projects, catalogTasks, categories]);

  const { dayMap, activeDays, totalFocusSeconds, totalDoneCheckpoints } =
    useMemo(() => {
      const map = new Map<string, DayActivity>();

      function ensureDay(key: string): DayActivity {
        let entry = map.get(key);
        if (!entry) {
          entry = {
            sessions: [],
            focusSeconds: 0,
            doneCheckpoints: 0,
            totalCheckpoints: 0,
            checkpointItems: [],
            level: 0,
          };
          map.set(key, entry);
        }
        return entry;
      }

      for (const s of sessions ?? []) {
        if (s.status !== 'completed' || s.accumulatedSeconds <= 0) continue;
        const ts = s.endedAt ?? s.startedAt;
        const key = format(new Date(ts), 'yyyy-MM-dd');
        if (!dateKeySet.has(key)) continue;
        const day = ensureDay(key);
        day.sessions.push(s);
        day.focusSeconds += s.accumulatedSeconds;
      }

      for (const entry of todayEntries ?? []) {
        if (!dateKeySet.has(entry.date)) continue;
        const day = ensureDay(entry.date);
        const taskObj = lookupMaps.taskMap.get(entry.catalogTaskId);
        const taskName = taskObj?.name ?? 'Task';
        const categoryName =
          lookupMaps.categoryMap.get(entry.categoryId) ?? 'Category';
        const subjectId = entry.subjectId ?? taskObj?.subjectId;
        const projectId = entry.projectId ?? taskObj?.projectId;
        const subjectTitle = subjectId
          ? lookupMaps.subjectMap.get(subjectId)
          : undefined;
        const projectTitle = projectId
          ? lookupMaps.projectMap.get(projectId)
          : undefined;

        day.totalCheckpoints += entry.checkpoints.length;
        for (const cp of entry.checkpoints) {
          if (!cp.done) continue;
          day.doneCheckpoints += 1;
          day.checkpointItems.push({
            id: `${entry.id}-${cp.id}`,
            text: cp.text,
            taskName,
            categoryName,
            subjectTitle,
            projectTitle,
          });
        }
      }

      let daysWithActivity = 0;
      let focusSum = 0;
      let checkpointSum = 0;

      for (const day of map.values()) {
        day.sessions.sort(
          (a, b) => (b.endedAt ?? b.startedAt) - (a.endedAt ?? a.startedAt)
        );
        day.level = getActivityLevel(day.focusSeconds, day.doneCheckpoints);
        if (day.level > 0) daysWithActivity += 1;
        focusSum += day.focusSeconds;
        checkpointSum += day.doneCheckpoints;
      }

      return {
        dayMap: map,
        activeDays: daysWithActivity,
        totalFocusSeconds: focusSum,
        totalDoneCheckpoints: checkpointSum,
      };
    }, [sessions, todayEntries, dateKeySet, lookupMaps]);

  const selectedDay = selectedDateKey ? dayMap.get(selectedDateKey) : undefined;
  const selectedLabel = selectedDateKey
    ? format(parseLocalDateKey(selectedDateKey), 'EEE, d MMM yyyy')
    : '';

  return (
    <div className="card cal-card">
      <div className="cal-head">
        <div>
          <h2 className="cal-title">Daily Activity</h2>
          <p className="cal-sub">
            {activeDays} active {activeDays === 1 ? 'day' : 'days'} ·{' '}
            {formatDuration(totalFocusSeconds)} focused · {totalDoneCheckpoints}{' '}
            {totalDoneCheckpoints === 1 ? 'checkpoint' : 'checkpoints'}
          </p>
        </div>
        <span className="subject-chip">Past 12m</span>
      </div>

      <div className="cal-scroll" ref={scrollRef}>
        <div className="cal-inner">
          <div className="cal-months-row">
            <div className="cal-weekday-spacer" aria-hidden="true" />
            <div className="cal-months">
              {monthLabels.map((label, idx) => (
                <div key={idx} className="cal-month-slot">
                  {label && <span className="cal-month-label">{label}</span>}
                </div>
              ))}
            </div>
          </div>

          <div className="cal-body">
            <div className="cal-weekdays" aria-hidden="true">
              <span className="cal-weekday-label" />
              <span className="cal-weekday-label">Mon</span>
              <span className="cal-weekday-label" />
              <span className="cal-weekday-label">Wed</span>
              <span className="cal-weekday-label" />
              <span className="cal-weekday-label">Fri</span>
              <span className="cal-weekday-label" />
            </div>

            <div className="cal-weeks" role="grid" aria-label="Daily activity calendar">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="cal-week" role="row">
                  {week.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const isFuture = day > today;
                    if (isFuture) {
                      return (
                        <span
                          key={key}
                          className="cal-cell future"
                          aria-hidden="true"
                        />
                      );
                    }

                    const info = dayMap.get(key);
                    const level = info?.level ?? 0;
                    const isToday = key === todayKey;
                    const isSelected = key === selectedDateKey;
                    const summary =
                      level === 0
                        ? 'No activity'
                        : `${formatDuration(info?.focusSeconds ?? 0)} focused, ${info?.doneCheckpoints ?? 0} checkpoints done`;

                    return (
                      <button
                        key={key}
                        type="button"
                        role="gridcell"
                        className={[
                          'cal-cell',
                          `level-${level}`,
                          isToday ? 'today' : '',
                          isSelected ? 'selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        aria-label={`${format(day, 'd MMM yyyy')}: ${summary}`}
                        aria-pressed={isSelected}
                        title={`${format(day, 'd MMM yyyy')} · ${summary}`}
                        onClick={() =>
                          setSelectedDateKey((prev) =>
                            prev === key ? null : key
                          )
                        }
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="cal-footer">
        <span className="cal-hint">Tap any day to see what you completed</span>
        <div className="cal-legend" aria-hidden="true">
          <span>Less</span>
          <span className="cal-legend-box level-0" />
          <span className="cal-legend-box level-1" />
          <span className="cal-legend-box level-2" />
          <span className="cal-legend-box level-3" />
          <span className="cal-legend-box level-4" />
          <span>More</span>
        </div>
      </div>

      {selectedDateKey && (
        <div className="cal-detail">
          <div className="cal-detail-head">
            <div>
              <h3 className="cal-detail-date">{selectedLabel}</h3>
              <span className="cal-detail-summary">
                {selectedDay && selectedDay.level > 0
                  ? `${formatDuration(selectedDay.focusSeconds)} focused · ${selectedDay.sessions.length} ${selectedDay.sessions.length === 1 ? 'session' : 'sessions'} · ${selectedDay.doneCheckpoints}${selectedDay.totalCheckpoints > 0 ? `/${selectedDay.totalCheckpoints}` : ''} checkpoints`
                  : 'Nothing completed yet on this day'}
              </span>
            </div>

            <button
              type="button"
              className="subject-icon-btn"
              onClick={() => setSelectedDateKey(null)}
              aria-label="Close day details"
            >
              <X size={14} />
            </button>
          </div>

          {selectedDay && selectedDay.sessions.length > 0 && (
            <div className="cal-detail-group">
              <span className="cal-detail-label">Focus sessions</span>
              {selectedDay.sessions.map((s) => {
                const subTitle =
                  lookupMaps.subjectMap.get(s.subjectId) ?? 'General';
                const projTitle = s.projectId
                  ? lookupMaps.projectMap.get(s.projectId)
                  : undefined;

                return (
                  <div key={s.id} className="cal-detail-row">
                    <Clock size={14} className="cal-detail-icon" />
                    <div className="cal-detail-content">
                      <div className="cal-detail-top">
                        <span className="cal-detail-title">{subTitle}</span>
                        <span className="cal-detail-meta">
                          {formatDuration(s.accumulatedSeconds)}
                        </span>
                      </div>
                      <div className="cal-detail-tags">
                        <span className="cal-mini-chip">
                          {SESSION_TYPE_LABELS[s.sessionType]}
                        </span>
                        {projTitle && (
                          <span className="cal-mini-chip accent">
                            {projTitle}
                          </span>
                        )}
                        {s.note && (
                          <span className="cal-detail-note">{s.note}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedDay && selectedDay.checkpointItems.length > 0 && (
            <div className="cal-detail-group">
              <span className="cal-detail-label">Completed checkpoints</span>
              {selectedDay.checkpointItems.map((cp) => (
                <div key={cp.id} className="cal-detail-row">
                  <Check size={14} className="cal-detail-icon check" />
                  <div className="cal-detail-content">
                    <span className="cal-detail-title">{cp.text}</span>
                    <div className="cal-detail-tags">
                      <span className="cal-mini-chip">{cp.categoryName}</span>
                      <span className="cal-mini-chip accent">
                        {cp.taskName}
                      </span>
                      {cp.projectTitle && (
                        <span className="cal-mini-chip">{cp.projectTitle}</span>
                      )}
                      {cp.subjectTitle && (
                        <span className="cal-mini-chip">{cp.subjectTitle}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}