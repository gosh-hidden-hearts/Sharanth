import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { appConfig } from '../../config/appConfig.js';
import { getDailyFallbackQuote, homeService } from './services/homeService.js';
import { WelcomeHero } from './components/WelcomeHero.jsx';
import { QuickAccessGrid } from './components/QuickAccessGrid.jsx';
import { MemoryHighlights } from './components/MemoryHighlights.jsx';
import { DailyQuoteCard } from './components/DailyQuoteCard.jsx';
import { HomeFooter } from './components/HomeFooter.jsx';
import './styles/home.css';

const INITIAL_DASHBOARD = {
  settings: {
    space_title: appConfig.appName,
    relationship_intro:
      'A quiet digital sanctuary built exclusively for our shared memories, private notes, and quiet moments together.',
    anniversary_date: null,
  },
  partners: [
    { display_name: appConfig.partners.partner1Name, avatar_url: null, role: 'partner_1' },
    { display_name: appConfig.partners.partner2Name, avatar_url: null, role: 'partner_2' },
  ],
  highlights: [],
  dailyQuote: getDailyFallbackQuote(),
  megaStatus: null,
  backendReachable: true,
};

export default function HomeModule() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(INITIAL_DASHBOARD);

  useEffect(() => {
    let active = true;
    homeService
      .getDashboardData()
      .then((data) => {
        if (active && data) {
          setDashboard(data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="home-page">
      <WelcomeHero
        settings={dashboard.settings}
        partners={dashboard.partners}
        currentUserEmail={user?.email}
      />
      {dashboard.backendReachable === false && (
        <div role="status" className="glass-card" style={{ padding: '0.85rem 1.15rem', color: 'var(--status-warning)', fontSize: '0.86rem' }}>
          Backend service is currently unavailable. You are signed in safely; synced photos, vault records, and live chat will connect once the backend server is online.
        </div>
      )}
      <QuickAccessGrid />
      <MemoryHighlights highlights={dashboard.highlights} megaStatus={dashboard.megaStatus} />
      <DailyQuoteCard quote={dashboard.dailyQuote} />
      <HomeFooter />
    </div>
  );
}
