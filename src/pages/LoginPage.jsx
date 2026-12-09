import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import { appConfig } from '../config/appConfig.js';

export default function LoginPage() {
  const { user, login, authError, isFirebaseConfigured } = useAuth();
  const backendHealth = useBackendHealth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.25rem' }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: 440, padding: '2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div className="pill-badge" style={{ marginBottom: '0.85rem' }}>
            <Sparkles size={14} />
            Private Two-User Sanctuary
          </div>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.75rem' }}>
            {appConfig.appName}
          </h1>
          <p style={{ margin: '0.45rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Authorized access only. Public sign-up is disabled.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div
            style={{
              marginBottom: '1rem',
              padding: '0.85rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(245, 194, 107, 0.1)',
              border: '1px solid rgba(245, 194, 107, 0.35)',
              color: 'var(--status-warning)',
              fontSize: '0.84rem',
              lineHeight: 1.5,
            }}
          >
            Firebase Web configuration is awaiting `.env` credentials (`VITE_FIREBASE_*`).
          </div>
        )}

        {(error || authError) && (
          <div
            style={{
              marginBottom: '1rem',
              padding: '0.8rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(255, 122, 144, 0.12)',
              border: '1px solid rgba(255, 122, 144, 0.35)',
              color: 'var(--status-danger)',
              fontSize: '0.86rem',
            }}
          >
            {error || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.95rem' }}>
          <label style={{ display: 'grid', gap: '0.4rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Authorized Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner1@example.com"
              style={{
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-glass)',
                background: 'rgba(9, 6, 16, 0.72)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: '0.4rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              style={{
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-glass)',
                background: 'rgba(9, 6, 16, 0.72)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <button type="submit" className="btn-primary" disabled={submitting || !isFirebaseConfigured}>
            <Lock size={16} />
            {submitting ? 'Signing In...' : 'Enter Private Universe'}
          </button>
        </form>

        <div style={{ marginTop: '1.2rem', fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Backend API: {backendHealth.reachable ? 'Online' : 'Offline'} • v{appConfig.appVersion}
        </div>
      </div>
    </div>
  );
}
