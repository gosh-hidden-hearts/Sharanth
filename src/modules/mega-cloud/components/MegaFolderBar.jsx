import { useState } from 'react';
import { ChevronRight, FolderPlus, Home } from 'lucide-react';

export function MegaFolderBar({
  currentPath,
  folderMap,
  connected,
  onNavigate,
  onCreateFolder,
}) {
  const [newFolderName, setNewFolderName] = useState('');
  const [creating, setCreating] = useState(false);

  const segments = String(currentPath || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  const shortcutFolders = Object.entries(folderMap || {});

  async function handleCreate(event) {
    event.preventDefault();
    const cleaned = newFolderName.trim().replace(/[/\\]+/g, '');
    if (!cleaned) return;
    setCreating(true);
    try {
      const target = currentPath ? `${currentPath}/${cleaned}` : cleaned;
      await onCreateFolder(target);
      setNewFolderName('');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="glass-card mega-folder-bar">
      <div className="mega-breadcrumbs" aria-label="Folder Breadcrumb">
        <button
          type="button"
          className={`mega-crumb ${!currentPath ? 'is-active' : ''}`}
          onClick={() => onNavigate('')}
        >
          <Home size={14} />
          Drive Root
        </button>
        {segments.map((segment, idx) => {
          const pathUpTo = segments.slice(0, idx + 1).join('/');
          const isLast = idx === segments.length - 1;
          return (
            <span key={pathUpTo} className="mega-crumb-wrap">
              <ChevronRight size={14} color="var(--text-muted)" />
              <button
                type="button"
                className={`mega-crumb ${isLast ? 'is-active' : ''}`}
                onClick={() => onNavigate(pathUpTo)}
              >
                {segment}
              </button>
            </span>
          );
        })}
      </div>

      {shortcutFolders.length > 0 && (
        <div className="mega-shortcuts">
          {shortcutFolders.map(([key, folderPath]) => (
            <button
              key={key}
              type="button"
              className={`mega-shortcut-pill ${currentPath === folderPath ? 'is-active' : ''}`}
              onClick={() => onNavigate(folderPath)}
            >
              {folderPath.replace(/^MEGA\//i, '')}
            </button>
          ))}
        </div>
      )}

      {connected && (
        <form onSubmit={handleCreate} className="mega-new-folder-form">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="New subfolder name..."
            className="mega-input"
            maxLength={100}
          />
          <button type="submit" className="btn-ghost" disabled={creating || !newFolderName.trim()}>
            <FolderPlus size={16} />
            Create Folder
          </button>
        </form>
      )}
    </div>
  );
}
