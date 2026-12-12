import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { EmailVerificationGate } from './EmailVerificationGate.jsx';

export function ProtectedRoute({ children }) {
  const {
    user,
    loading,
    isEmailVerified,
    logout,
    refreshVerification,
    resendVerificationEmail,
  } = useAuth();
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

  if (!user.isAdmin && !isEmailVerified) {
    return (
      <EmailVerificationGate
        email={user.email}
        onResend={resendVerificationEmail}
        onRefresh={refreshVerification}
        onLogout={logout}
      />
    );
  }

  return children;
}
