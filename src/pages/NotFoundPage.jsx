import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="glass-card" style={{ padding: '2rem', textAlign: 'center' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>Page Not Found</h1>
      <p style={{ color: 'var(--text-secondary)' }}>This space does not exist inside our universe.</p>
      <Link to="/" className="btn-primary" style={{ marginTop: '0.75rem' }}>
        Return Home
      </Link>
    </div>
  );
}
