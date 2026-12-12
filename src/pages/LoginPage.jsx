import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import { appConfig } from '../config/appConfig.js';

export default function LoginPage() {
  const { user, login, sendPasswordReset, authError, isFirebaseConfigured } = useAuth();
  const backendHealth = useBackendHealth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset() {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your authorized email above first to request a password reset.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setNotice('If this authorized email is registered, a password reset link has been sent.');
    } catch (err) {
      setError(err.message || 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.25rem' }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: 448, padding: '2.1rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.65rem' }}>
          <div className="pill-badge" style={{ marginBottom: '0.95rem' }}>
            <Sparkles size={14} />
            Private Two-User Sanctuary
          </div>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700 }}>
            {appConfig.appName}
          </h1>
          <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Authorized access only. Public registration is permanently disabled.
          </p>
        </div>

        {!isFirebaseConfigured && !appConfig.isBackendConfigured && (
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
            Authentication service is not configured yet.
          </div>
        )}

        {(error || authError) && (
          <div
            role="alert"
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

        {notice && (
          <div
            role="status"
            style={{
              marginBottom: '1rem',
              padding: '0.8rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(91, 228, 168, 0.1)',
              border: '1px solid rgba(91, 228, 168, 0.35)',
              color: 'var(--status-success)',
              fontSize: '0.86rem',
            }}
          >
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
          <label style={{ display: 'grid', gap: '0.42rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Authorized Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
              style={{
                minHeight: 46,
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-glass)',
                background: 'rgba(8, 4, 15, 0.76)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: '0.42rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Password
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                style={{
                  width: '100%',
                  minHeight: 46,
                  padding: '0.78rem 2.8rem 0.78rem 0.95rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-glass)',
                  background: 'rgba(8, 4, 15, 0.76)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                style={{
                  position: 'absolute',
                  right: '0.5rem',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || (!isFirebaseConfigured && !appConfig.isBackendConfigured)}
          >
            <Lock size={16} />
            {submitting ? 'Verifying Credentials...' : 'Enter Private Universe'}
          </button>

          <button
            type="button"
            className="btn-ghost"
            disabled={submitting || !isFirebaseConfigured}
            onClick={handlePasswordReset}
            style={{ fontSize: '0.82rem', minHeight: 38 }}
          >
            Forgot password?
          </button>
        </form>

        <div
          style={{
            marginTop: '1.35rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border-glass)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.76rem',
            color: 'var(--text-muted)',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ShieldCheck size={14} color="var(--accent-lavender)" />
            Two-User Allowlist Active
          </span>
          <span>
            {backendHealth.reachable ? 'Connected' : 'Offline'} • v{appConfig.appVersion}
          </span>
        </div>
      </div>
    </div>
  );
}
