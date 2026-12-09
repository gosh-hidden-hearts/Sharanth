import { Lock, Sparkles } from 'lucide-react';
import { appConfig } from '../../../config/appConfig.js';

export function HomeFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="glass-card home-footer">
      <div className="home-footer__romantic">
        <Sparkles size={16} color="var(--accent-pink)" />
        <span>Built with quiet devotion, preserved strictly for two.</span>
      </div>

      <div className="home-footer__meta">
        <span className="home-footer__privacy">
          <Lock size={13} color="var(--accent-lavender)" />
          Private Two-User Access • Verified Entry • Encrypted Personal Locker
        </span>
        <span>
          v{appConfig.appVersion} • © {year} {appConfig.appName}
        </span>
      </div>
    </footer>
  );
}
