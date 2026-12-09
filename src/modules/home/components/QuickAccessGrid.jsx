import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { getHomeQuickAccessModules, getModuleIcon } from '../../../app/moduleRegistry.js';

export function QuickAccessGrid() {
  const allHomeModules = getHomeQuickAccessModules();
  const primaryCards = allHomeModules.filter((mod) => mod.navGroup === 'primary');
  const companionCards = allHomeModules.filter((mod) => mod.navGroup !== 'primary');

  return (
    <section aria-label="Quick Access Spaces" className="home-section">
      <div className="section-heading">
        <div>
          <h2>Our Private Spaces</h2>
          <p>Direct gateways into our safety locker, shared memories, cloud drive, and private chat.</p>
        </div>
      </div>

      <div className="home-quick-grid">
        {primaryCards.map((mod) => {
          const Icon = getModuleIcon(mod.icon);
          return (
            <Link
              key={mod.id}
              to={mod.route}
              className={`glass-card glass-card--interactive quick-card quick-card--${mod.id}`}
            >
              <div className="quick-card__header">
                <span className="quick-card__icon">
                  <Icon size={22} />
                </span>
                <span className="quick-card__arrow" aria-hidden="true">
                  <ArrowUpRight size={17} />
                </span>
              </div>
              <h3 className="quick-card__title">{mod.name}</h3>
              <p className="quick-card__desc">{mod.description}</p>
            </Link>
          );
        })}
      </div>

      {companionCards.length > 0 && (
        <div className="home-companion-grid">
          {companionCards.map((mod) => {
            const Icon = getModuleIcon(mod.icon);
            return (
              <Link
                key={mod.id}
                to={mod.route}
                className="glass-card glass-card--interactive companion-card"
              >
                <span className="quick-card__icon quick-card__icon--sm">
                  <Icon size={18} />
                </span>
                <div className="companion-card__body">
                  <strong>{mod.name}</strong>
                  <span>{mod.description}</span>
                </div>
                <ArrowUpRight size={16} color="var(--text-muted)" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
