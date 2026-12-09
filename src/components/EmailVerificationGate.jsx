import { useState } from 'react';
import { LogOut, MailCheck, RefreshCw } from 'lucide-react';

export function EmailVerificationGate({ email, onResend, onRefresh, onLogout }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function handleResend() {
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      await onResend();
      setFeedback('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(err.message || 'Unable to send verification email right now.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRefresh() {
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      const updated = await onRefresh();
      if (!updated?.emailVerified) {
        setFeedback('Email is not verified yet. Please click the verification link in your email.');
      }
    } catch (err) {
      setError(err.message || 'Unable to check verification status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
      <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: '2rem', textAlign: 'center' }}>
        <div
          style={{
            width: 52,
            height: 52,
            margin: '0 auto 1rem',
            borderRadius: '16px',
            display: 'grid',
            placeItems: 'center',
            background: 'rgba(240, 164, 215, 0.14)',
            border: '1px solid rgba(240, 164, 215, 0.35)',
            color: 'var(--accent-pink)',
          }}
        >
          <MailCheck size={24} />
        </div>

        <h1 style={{ fontFamily: 'var(--font-display)', margin: '0 0 0.5rem' }}>
          Email Verification Required
        </h1>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 1.25rem' }}>
          Only verified couple accounts can enter this sanctuary. Please verify{' '}
          <strong>{email || 'your authorized email'}</strong> before continuing.
        </p>

        {feedback && (
          <div
            role="status"
            style={{
              marginBottom: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(91, 228, 168, 0.1)',
              border: '1px solid rgba(91, 228, 168, 0.35)',
              color: 'var(--status-success)',
              fontSize: '0.86rem',
            }}
          >
            {feedback}
          </div>
        )}

        {error && (
          <div
            role="alert"
            style={{
              marginBottom: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(255, 122, 144, 0.12)',
              border: '1px solid rgba(255, 122, 144, 0.35)',
              color: 'var(--status-danger)',
              fontSize: '0.86rem',
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn-primary" disabled={busy} onClick={handleRefresh}>
            <RefreshCw size={16} />
            I&apos;ve Verified — Continue
          </button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={handleResend}>
            Resend Email
          </button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={onLogout}>
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
