import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { TodayPage } from '../features/today/TodayPage';
import { FocusPage } from '../features/focus/FocusPage';
import { PlanPage } from '../features/plan/PlanPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { MorePage } from '../features/more/MorePage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<TodayPage />} />
          <Route path="/focus" element={<FocusPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}