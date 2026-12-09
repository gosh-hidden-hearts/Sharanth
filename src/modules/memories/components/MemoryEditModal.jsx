import { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';

export function MemoryEditModal({
  memory,
  albums = [],
  supabaseConfigured = true,
  onClose,
  onSave,
  onRenameMegaOnly,
}) {
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [description, setDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [albumId, setAlbumId] = useState('');
  const [location, setLocation] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [renameMegaFile, setRenameMegaFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!memory) return;
    setTitle(memory.title || '');
    setCaption(memory.caption || '');
    setDescription(memory.description || '');
    setMemoryDate(memory.memory_date || new Date().toISOString().slice(0, 10));
    setAlbumId(memory.album_id || '');
    setLocation(memory.location || '');
    setIsFavorite(Boolean(memory.is_favorite));
    setRenameMegaFile(false);
    setError('');
  }, [memory]);

  if (!memory) return null;

  const isUnsavedMega = memory.isSaved === false;
  const leadFile = memory.memory_files?.[0];

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      if (!supabaseConfigured && leadFile?.mega_node_id) {
        await onRenameMegaOnly(leadFile.mega_node_id, title.trim(), leadFile.file_name);
        onClose();
        return;
      }

      await onSave(memory, {
        title: title.trim(),
        caption: caption.trim(),
        description: description.trim(),
        memory_date: memoryDate,
        album_id: albumId || null,
        location: location.trim(),
        is_favorite: isFavorite,
        renameMegaFile,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save memory changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="memories-modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit or Save Memory">
      <div className="glass-card memories-modal">
        <div className="memories-modal__header">
          <h2>{isUnsavedMega ? 'Save & Edit MEGA Memory' : 'Edit Memory Details'}</h2>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {!supabaseConfigured && (
          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(245, 194, 107, 0.1)',
              border: '1px solid rgba(245, 194, 107, 0.35)',
              color: 'var(--status-warning)',
              fontSize: '0.84rem',
            }}
          >
            Supabase is awaiting configuration in <code>backend/.env</code>. Submitting will rename
            the file directly on MEGA Cloud; add Supabase keys to persist captions, albums &amp; favourites.
          </div>
        )}

        <form onSubmit={handleSubmit} className="memories-modal__form">
          <div className="memories-form-row">
            <label className="memories-field">
              <span>Memory Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="memories-input"
              />
            </label>

            <label className="memories-field">
              <span>Date *</span>
              <input
                type="date"
                required
                disabled={!supabaseConfigured}
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                className="memories-input"
              />
            </label>
          </div>

          <div className="memories-form-row">
            <label className="memories-field">
              <span>Category / Album</span>
              <select
                disabled={!supabaseConfigured}
                value={albumId}
                onChange={(e) => setAlbumId(e.target.value)}
                className="memories-input"
              >
                <option value="">Shared Memories</option>
                {albums.map((album) => (
                  <option key={album.id} value={album.id}>
                    {album.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="memories-field">
              <span>Location</span>
              <input
                type="text"
                disabled={!supabaseConfigured}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="memories-input"
              />
            </label>
          </div>

          <label className="memories-field">
            <span>Caption</span>
            <input
              type="text"
              disabled={!supabaseConfigured}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a romantic caption..."
              className="memories-input"
            />
          </label>

          <label className="memories-field">
            <span>Story / Description</span>
            <textarea
              rows={3}
              disabled={!supabaseConfigured}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes about this photo or video..."
              className="memories-input"
            />
          </label>

          <div style={{ display: 'grid', gap: '0.45rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {supabaseConfigured && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                />
                Mark as Favourite Memory
              </label>
            )}
            {leadFile?.mega_node_id && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  type="checkbox"
                  checked={!supabaseConfigured || renameMegaFile}
                  disabled={!supabaseConfigured}
                  onChange={(e) => setRenameMegaFile(e.target.checked)}
                />
                Also rename file on MEGA Cloud ({leadFile.file_name})
              </label>
            )}
          </div>

          {error && (
            <div role="alert" className="memories-alert">
              {error}
            </div>
          )}

          <div className="memories-modal__footer">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving || !title.trim()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving
                ? 'Saving...'
                : !supabaseConfigured
                  ? 'Rename in MEGA'
                  : isUnsavedMega
                    ? 'Save to Memories'
                    : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
