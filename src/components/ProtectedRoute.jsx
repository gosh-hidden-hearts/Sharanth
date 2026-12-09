import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { requestVerificationEmail } from '../services/firebase/firebaseClient.js';

export function ProtectedRoute({ children }) {
  const { user, loading, isEmailVerified, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
        Verifying private session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isEmailVerified) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
        <div className="glass-card" style={{ maxWidth: 460, padding: '1.8rem', textAlign: 'center' }}>
          <h1 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>Email Verification Required</h1>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Only verified couple accounts can enter this universe. Please verify your email address and sign in again.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1.25rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={() => requestVerificationEmail()}>
              Resend Verification Email
            </button>
            <button type="button" className="btn-ghost" onClick={logout}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
