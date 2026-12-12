import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { EmailVerificationGate } from './EmailVerificationGate.jsx';

export function ProtectedRoute({ children }) {
  return children;
}
