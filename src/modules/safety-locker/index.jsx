import { LockKeyhole } from 'lucide-react';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { VaultStatusNotice } from './components/VaultStatusNotice.jsx';
import './styles/safetyLocker.css';

export default function SafetyLockerModule() {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <ModuleScaffold
        title="Safety Locker"
        subtitle="Owner-only zero-knowledge encrypted notes and password vault"
        phase="Phase 2 Scaffold • Phase 8 Full Vault"
        icon={LockKeyhole}
        capabilities={[
          'Client-side PBKDF2 + AES-256-GCM encryption via Web Crypto API',
          'Owner-only Supabase Row Level Security isolation',
          'Auto-lock session timer & secondary authentication gate before reveal',
        ]}
      />
      <VaultStatusNotice />
    </div>
  );
}
