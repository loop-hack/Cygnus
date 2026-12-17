import { NavLink, Outlet } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import {
  LayoutDashboard,
  Timer,
  FolderKanban,
  BarChart3,
  Menu,
} from 'lucide-react';
import { db } from '../db/schema';

const NAV_ITEMS = [
  { to: '/', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/focus', label: 'Focus', icon: Timer, end: false },
  { to: '/plan', label: 'Plan', icon: FolderKanban, end: false },
  { to: '/progress', label: 'Progress', icon: BarChart3, end: false },
  { to: '/more', label: 'More', icon: Menu, end: false },
] as const;

function BrandLockup() {
  return (
    <div className="brand-lockup">
      <div className="brand-emblem" aria-hidden="true">
        <img
          src="/cygnus-mark.png"
          alt=""
          className="brand-mark-img"
          width={26}
          height={26}
        />
      </div>
      <div className="brand-text">
        <span className="brand-title">Cygnus</span>
        <span className="brand-tagline">Focus · Craft</span>
      </div>
    </div>
  );
}

function ConstellationBackdrop() {
  return (
    <svg
      className="header-constellation"
      viewBox="0 0 180 56"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <path
        d="M36 44L78 28L124 14M60 12L78 28L106 46"
        stroke="#c5ba94"
        strokeOpacity="0.2"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <path
        d="M124 14L125.6 10.4L129.2 12L125.6 13.6L124 17.2L122.4 13.6L118.8 12L122.4 10.4L124 6.8Z"
        fill="#f2ede2"
        fillOpacity="0.34"
        transform="translate(0 2)"
      />
      <circle cx="36" cy="44" r="1.4" fill="#c5ba94" fillOpacity="0.32" />
      <circle cx="78" cy="28" r="1.8" fill="#94a883" fillOpacity="0.45" />
      <circle cx="60" cy="12" r="1.2" fill="#f2ede2" fillOpacity="0.26" />
      <circle cx="106" cy="46" r="1.3" fill="#c5ba94" fillOpacity="0.28" />
      <circle cx="152" cy="36" r="1" fill="#f2ede2" fillOpacity="0.22" />
      <circle cx="164" cy="15" r="0.9" fill="#94a883" fillOpacity="0.3" />
    </svg>
  );
}

export function AppShell() {
  const activeSession = useLiveQuery(
    () => db.sessions.where('status').anyOf(['running', 'paused']).first(),
    []
  );
  const todayLabel = format(new Date(), 'EEE · d MMM');

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandLockup />
        </div>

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

      <div className="main-column">
        <header className="mobile-header">
          <ConstellationBackdrop />

          <NavLink to="/" className="brand-link" aria-label="Cygnus home">
            <BrandLockup />
          </NavLink>

          {activeSession ? (
            <NavLink
              to="/focus"
              className={
                activeSession.status === 'running'
                  ? 'header-status-pill live'
                  : 'header-status-pill paused'
              }
            >
              <span className="header-status-dot" aria-hidden="true" />
              <span>
                {activeSession.status === 'running' ? 'Focusing' : 'Paused'}
              </span>
            </NavLink>
          ) : (
            <span className="header-status-pill date" aria-label="Today's date">
              <svg
                width="10"
                height="10"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7L6 0.5Z"
                  fill="#c5ba94"
                />
              </svg>
              <span>{todayLabel}</span>
            </span>
          )}
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>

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