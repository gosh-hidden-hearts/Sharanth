import { HeartHandshake } from 'lucide-react';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { QuotesModuleCard } from './components/QuotesModuleCard.jsx';
import './styles/quotes.css';

export default function QuotesModule() {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <ModuleScaffold
        title="Quotes & Romantic Notes"
        subtitle="Daily love quotes, cute notes, personalized messages & saved favourites"
        phase="Phase 2 Scaffold • Phase 10 Quotes Hub"
        icon={HeartHandshake}
        capabilities={[
          'Daily featured love quote synced directly to Home dashboard',
          'Relationship quotes, cute messages & custom personal notes',
          'Save and organize favourites inside Supabase favourite_quotes',
        ]}
      />
      <QuotesModuleCard />
    </div>
  );
}
