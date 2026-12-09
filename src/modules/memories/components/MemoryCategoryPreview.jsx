const DEFAULT_CATEGORIES = [
  'Our First Memories',
  'Special Days',
  'Birthday Memories',
  'Travel Memories',
  'Favourite Moments',
  'Random Memories',
  'Shared Memories',
];

export function MemoryCategoryPreview() {
  return (
    <div className="glass-card" style={{ padding: '1.1rem 1.25rem' }}>
      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.65rem' }}>
        Seeded Memory Categories (SQL Migration 003)
      </div>
      <div className="memories-categories-list">
        {DEFAULT_CATEGORIES.map((category) => (
          <span key={category} className="pill-badge">
            {category}
          </span>
        ))}
      </div>
    </div>
  );
}
