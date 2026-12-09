import { useState } from 'react';
import { Calendar, Download, Edit3, Heart, MapPin, Save, Trash2, X } from 'lucide-react';

export function MemoryViewerModal({
  memory,
  streamUrl,
  downloadUrl,
  supabaseConfigured = true,
  onClose,
  onEdit,
  onToggleFavorite,
  onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteMega, setDeleteMega] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!memory) return null;

  const leadFile = memory.memory_files?.[0];
  const isUnsavedMega = memory.isSaved === false;

  async function handleConfirmDelete() {
    setBusy(true);
    try {
      await onDelete(memory, isUnsavedMega || deleteMega);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="memories-modal-backdrop" role="dialog" aria-modal="true" aria-label={memory.title}>
      <div className="glass-card memories-viewer">
        <div className="memories-modal__header">
          <div>
            <h2>{memory.title}</h2>
            <div className="memories-viewer__meta">
              <span>
                <Calendar size={13} /> {memory.memory_date}
              </span>
              {memory.memory_albums?.name && <span className="pill-badge">{memory.memory_albums.name}</span>}
              {isUnsavedMega && <span className="pill-badge">MEGA Cloud Media</span>}
              {memory.location && (
                <span>
                  <MapPin size={13} /> {memory.location}
                </span>
              )}
            </div>
          </div>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="memories-viewer__stage">
          {leadFile?.media_type === 'video' && streamUrl ? (
            <video src={streamUrl} controls autoPlay playsInline />
          ) : streamUrl ? (
            <img src={streamUrl} alt={memory.title} />
          ) : (
            <div style={{ color: 'var(--text-muted)', padding: '2rem' }}>Media stream unavailable.</div>
          )}
        </div>

        {(memory.caption || memory.description) && (
          <div className="memories-viewer__story">
            {memory.caption && <p className="memories-viewer__caption">“{memory.caption}”</p>}
            {memory.description && <p className="memories-viewer__desc">{memory.description}</p>}
          </div>
        )}

        <div className="memories-modal__footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onEdit(memory)}
            >
              {isUnsavedMega && supabaseConfigured ? <Save size={16} /> : <Edit3 size={16} />}
              {isUnsavedMega && supabaseConfigured ? 'Save & Edit Details' : 'Edit'}
            </button>
            {supabaseConfigured && !isUnsavedMega && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onToggleFavorite(memory)}
                style={{ color: memory.is_favorite ? 'var(--accent-pink)' : undefined }}
              >
                <Heart size={16} fill={memory.is_favorite ? 'currentColor' : 'none'} />
                {memory.is_favorite ? 'Favourited' : 'Favourite'}
              </button>
            )}
            {downloadUrl && (
              <a href={downloadUrl} download={leadFile?.file_name || 'memory'} className="btn-ghost">
                <Download size={16} />
                Download
              </a>
            )}
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setConfirmDelete(true)}
              style={{ color: 'var(--status-danger)' }}
            >
              <Trash2 size={16} />
              Delete
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              {!isUnsavedMega && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem' }}>
                  <input
                    type="checkbox"
                    checked={deleteMega}
                    onChange={(e) => setDeleteMega(e.target.checked)}
                  />
                  Also trash file in MEGA
                </label>
              )}
              <button
                type="button"
                className="btn-ghost"
                disabled={busy}
                onClick={handleConfirmDelete}
                style={{ color: 'var(--status-danger)' }}
              >
                {isUnsavedMega ? 'Move MEGA File to Bin' : 'Confirm Delete'}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
