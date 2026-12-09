import { Sparkles } from 'lucide-react';
import { appConfig } from '../../config/appConfig.js';
import { formatFriendlyDate } from '../../utils/formatters.js';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { QuickAccessGrid } from './components/QuickAccessGrid.jsx';
import './styles/home.css';

export default function HomeModule() {
  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <ModuleScaffold
        title={appConfig.appName}
        subtitle={`${appConfig.partners.partner1Name} & ${appConfig.partners.partner2Name} • ${formatFriendlyDate()}`}
        phase="Phase 2 Scaffold • Phase 3 Home UI Next"
        icon={Sparkles}
        capabilities={[
          'Personalized couple welcome & relationship milestone header (Phase 3)',
          'Dynamic quick-access navigation powered by moduleRegistry.js',
          'Recent MEGA memory highlights & daily love quote integration (Phases 7 & 10)',
        ]}
      />
      <QuickAccessGrid />
    </div>
  );
}
