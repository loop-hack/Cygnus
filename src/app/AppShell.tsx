import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Timer,
  FolderKanban,
  BarChart3,
  Menu,
  Play,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/focus', label: 'Focus', icon: Timer, end: false },
  { to: '/plan', label: 'Plan', icon: FolderKanban, end: false },
  { to: '/progress', label: 'Progress', icon: BarChart3, end: false },
  { to: '/more', label: 'More', icon: Menu, end: false },
] as const;

export function AppShell() {
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="brand">Cygnus</div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => navigate('/focus')}
        >
          <Play size={16} />
          Start Focus
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                isActive ? 'nav-item active' : 'nav-item'
              }
            >
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="main-column">
        <header className="mobile-header">
          <span className="brand">Cygnus</span>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate('/focus')}
          >
            <Play size={14} />
            Focus
          </button>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              isActive ? 'nav-item active' : 'nav-item'
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}