const FOLDER_BLUEPRINT = [
  'MEGA/PERSONAL/USER_1',
  'MEGA/PERSONAL/USER_2',
  'MEGA/SHARED/MEMORIES',
  'MEGA/SHARED/PHOTOS',
  'MEGA/SHARED/VIDEOS',
  'MEGA/SHARED/SPECIAL_DAYS',
];

export function MegaFolderBlueprint() {
  return (
    <div className="glass-card" style={{ padding: '1.1rem 1.25rem' }}>
      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.65rem' }}>
        Configured MEGA Folder Hierarchy (Backend-Only Credentials)
      </div>
      <div className="mega-folder-tree">
        {FOLDER_BLUEPRINT.map((folder) => (
          <div key={folder}>{folder}</div>
        ))}
      </div>
    </div>
  );
}
