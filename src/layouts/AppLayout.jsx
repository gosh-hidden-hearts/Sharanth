import { NavLink, Outlet } from 'react-router-dom';
import { LogOut, Sparkles } from 'lucide-react';
import { getEnabledModules, getModuleIcon } from '../app/moduleRegistry.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import { appConfig } from '../config/appConfig.js';
import './AppLayout.css';

export function AppLayout() {
  const { user, logout } = useAuth();
  const backendHealth = useBackendHealth();
  const modules = getEnabledModules();

  return (
    <div className="app-shell">
      <aside className="app-sidebar glass-card">
        <div className="app-brand">
          <span className="app-brand__icon">
            <Sparkles size={18} />
          </span>
          <div>
            <div className="app-brand__title">US</div>
            <div className="app-brand__sub">Our Private Universe</div>
          </div>
        </div>

        <nav className="app-nav" aria-label="Primary Navigation">
          {modules.map((mod) => {
            const Icon = getModuleIcon(mod.icon);
            return (
              <NavLink
                key={mod.id}
                to={mod.route}
                end={mod.route === '/'}
                className={({ isActive }) => `app-nav__link ${isActive ? 'is-active' : ''}`}
              >
                <Icon size={18} />
                <span>{mod.name}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="app-sidebar__footer">
          <div className="app-status-line">
            <span className={`status-dot ${backendHealth.reachable ? 'is-online' : 'is-offline'}`} />
            <span>{backendHealth.reachable ? 'API Connected' : 'API Offline'}</span>
          </div>
          {user && (
            <button type="button" className="btn-ghost" onClick={logout} style={{ width: '100%' }}>
              <LogOut size={16} />
              Sign Out
            </button>
          )}
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            v{appConfig.appVersion} • Private Two-User Mode
          </div>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="mobile-dock glass-card" aria-label="Mobile Navigation">
        {modules.slice(0, 5).map((mod) => {
          const Icon = getModuleIcon(mod.icon);
          return (
            <NavLink
              key={mod.id}
              to={mod.route}
              end={mod.route === '/'}
              className={({ isActive }) => `mobile-dock__link ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={19} />
              <span>{mod.name.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
