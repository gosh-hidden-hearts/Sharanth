import { ShieldAlert } from 'lucide-react';

export function VaultStatusNotice() {
  return (
    <div className="glass-card safety-locker-panel" style={{ padding: '1rem 1.25rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
      <ShieldAlert size={18} color="var(--accent-pink)" />
      <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        Zero-knowledge architecture: vault entries are encrypted locally in your browser with AES-256-GCM before storage.
      </span>
    </div>
  );
}
