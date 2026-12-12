import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, Sparkles, X } from 'lucide-react';
import { getEnabledModules, getModuleIcon } from '../app/moduleRegistry.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import { appConfig } from '../config/appConfig.js';
import './AppLayout.css';

export function AppLayout() {
  const { user, logout } = useAuth();
  const backendHealth = useBackendHealth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStandardUser = Boolean(user && user.isAdmin === false);
  const modules = isStandardUser ? [] : getEnabledModules();
  const dockModules = modules.slice(0, 4);
  const currentModule = modules.find((mod) =>
    mod.route === '/' ? location.pathname === '/' : location.pathname.startsWith(mod.route)
  );

  return (
    <div className="app-shell">
      <aside className="app-sidebar glass-card">
        <div className="app-brand">
          <span className="app-brand__icon">
            <Sparkles size={19} />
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
          <div className="app-status-card">
            <div className="app-status-line">
              <span className={`status-dot ${backendHealth.reachable ? 'is-online' : 'is-offline'}`} />
              <span>{backendHealth.reachable ? 'Connected' : 'Offline'}</span>
            </div>
            <div className="app-status-meta">
              <ShieldCheck size={14} color="var(--accent-lavender)" />
              <span>{user?.email || 'Verified Partner'}</span>
            </div>
          </div>

          {user && (
            <button type="button" className="btn-ghost" onClick={logout} style={{ width: '100%' }}>
              <LogOut size={16} />
              Sign Out
            </button>
          )}
          <div className="app-version-note">
            v{appConfig.appVersion} • Private Two-User Space
          </div>
        </div>
      </aside>

      <div className="app-content-column">
        <header className="mobile-topbar glass-card">
          <div className="mobile-topbar__brand">
            <span className="app-brand__icon app-brand__icon--sm">
              <Sparkles size={16} />
            </span>
            <div>
              <div className="mobile-topbar__title">{currentModule?.name || 'US'}</div>
              <div className="mobile-topbar__sub">Our Private Universe</div>
            </div>
          </div>

          <div className="mobile-topbar__actions">
            <span
              className={`status-dot ${backendHealth.reachable ? 'is-online' : 'is-offline'}`}
              title={backendHealth.reachable ? 'Connected' : 'Offline'}
            />
            <button
              type="button"
              className="mobile-icon-btn"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="mobile-drawer glass-card" role="dialog" aria-label="All Modules">
            <div className="mobile-drawer__list">
              {modules.map((mod) => {
                const Icon = getModuleIcon(mod.icon);
                return (
                  <NavLink
                    key={mod.id}
                    to={mod.route}
                    end={mod.route === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) => `app-nav__link ${isActive ? 'is-active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{mod.name}</span>
                  </NavLink>
                );
              })}
            </div>
            {user && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                style={{ width: '100%', marginTop: '0.65rem' }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            )}
          </div>
        )}

        <main className="app-main">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-dock glass-card" aria-label="Mobile Navigation">
        {dockModules.map((mod) => {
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
        <button
          type="button"
          className={`mobile-dock__link mobile-dock__btn ${mobileMenuOpen ? 'is-active' : ''}`}
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label="More modules"
        >
          <Menu size={19} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
