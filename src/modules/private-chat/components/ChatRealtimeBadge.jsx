export function ChatRealtimeBadge() {
  return (
    <div className="glass-card chat-shell-placeholder" style={{ padding: '1.1rem 1.25rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
      Supabase Realtime channel + PostgreSQL RLS policy ready in <code>database/migrations/002_rls_policies.sql</code>.
    </div>
  );
}
