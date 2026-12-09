import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getHomeQuickAccessModules, getModuleIcon } from '../../../app/moduleRegistry.js';

export function QuickAccessGrid() {
  const modules = getHomeQuickAccessModules();

  return (
    <div className="home-module-grid">
      {modules.map((mod) => {
        const Icon = getModuleIcon(mod.icon);
        return (
          <Link key={mod.id} to={mod.route} className="glass-card glass-card--interactive" style={{ padding: '1.2rem', display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ color: 'var(--accent-pink)' }}>
                <Icon size={22} />
              </span>
              <ArrowRight size={16} color="var(--text-muted)" />
            </div>
            <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.05rem' }}>{mod.name}</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>{mod.description}</p>
          </Link>
        );
      })}
    </div>
  );
}
