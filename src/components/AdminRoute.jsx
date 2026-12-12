import { Navigate, useLocation } from 'react-router-dom';
import { LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminRoute({ children }) {
  const { user, isAdmin, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
        Verifying Admin authorization...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return (
      <div style={{ minHeight: '65vh', display: 'grid', placeItems: 'center', padding: '1.25rem' }}>
        <div className="glass-card" style={{ maxWidth: 460, width: '100%', padding: '2rem', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', padding: '0.75rem', borderRadius: '999px', background: 'rgba(255, 122, 144, 0.14)', color: 'var(--status-danger)', marginBottom: '1rem' }}>
            <ShieldAlert size={26} />
          </div>
          <h2 style={{ margin: '0 0 0.65rem', fontFamily: 'var(--font-display)', fontSize: '1.65rem' }}>
            Admin Access Restricted
          </h2>
          <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.55 }}>
            Signed in via Firebase Authentication as <strong>{user.email}</strong> (Standard User).
          </p>
          <p style={{ margin: '0 0 1.4rem', color: 'var(--text-muted)', fontSize: '0.84rem', lineHeight: 1.5 }}>
            Admin dashboard access is strictly restricted to the two authorized Admin sessions.
          </p>
          <button type="button" className="btn-ghost" onClick={logout} style={{ width: '100%' }}>
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return children;
}
