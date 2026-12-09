import { Lock, ShieldCheck } from 'lucide-react';

export function ModuleScaffold({ title, subtitle, phase, icon: Icon, capabilities = [] }) {
  return (
    <section className="glass-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '14px',
              display: 'grid',
              placeItems: 'center',
              background: 'linear-gradient(135deg, rgba(232,156,208,0.2), rgba(196,168,255,0.2))',
              border: '1px solid rgba(232,156,208,0.35)',
              color: 'var(--accent-pink)',
            }}
          >
            {Icon ? <Icon size={22} /> : <Lock size={22} />}
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontFamily: 'var(--font-display)' }}>{title}</h1>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>{subtitle}</p>
          </div>
        </div>
        <span className="pill-badge">
          <ShieldCheck size={14} />
          {phase}
        </span>
      </div>

      {capabilities.length > 0 && (
        <ul style={{ marginTop: '1.25rem', paddingLeft: '1.2rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          {capabilities.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
