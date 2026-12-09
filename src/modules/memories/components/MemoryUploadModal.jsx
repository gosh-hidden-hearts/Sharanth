import { useEffect, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { formatBytes } from '../../../utils/formatters.js';

export function MemoryUploadModal({ open, albums, onClose, onSubmit }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [description, setDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [albumId, setAlbumId] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && albums.length > 0 && !albumId) {
      setAlbumId(albums[0].id);
    }
  }, [open, albums, albumId]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) {
      setError('Select a photo or video to upload.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title.trim());
      formData.append('caption', caption.trim());
      formData.append('description', description.trim());
      formData.append('memory_date', memoryDate);
      if (albumId) formData.append('album_id', albumId);
      if (location.trim()) formData.append('location', location.trim());

      await onSubmit(formData);
      setFile(null);
      setTitle('');
      setCaption('');
      setDescription('');
      setLocation('');
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save memory.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="memories-modal-backdrop" role="dialog" aria-modal="true" aria-label="Add Memory">
      <div className="glass-card memories-modal">
        <div className="memories-modal__header">
          <h2>Capture a Memory</h2>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="memories-modal__form">
          <label className="memories-field">
            <span>Photo or Video</span>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          {file && (
            <div className="memories-upload-preview">
              {file.type.startsWith('image/') && previewUrl && <img src={previewUrl} alt="Preview" />}
              {file.type.startsWith('video/') && previewUrl && <video src={previewUrl} controls muted />}
              <small>
                {file.name} ({formatBytes(file.size)})
              </small>
            </div>
          )}

          <div className="memories-form-row">
            <label className="memories-field">
              <span>Memory Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Sunset by the shore..."
                className="memories-input"
              />
            </label>

            <label className="memories-field">
              <span>Date *</span>
              <input
                type="date"
                required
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
              <span>Location (optional)</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Pondicherry, Home..."
                className="memories-input"
              />
            </label>
          </div>

          <label className="memories-field">
            <span>Short Caption</span>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="A brief romantic line..."
              className="memories-input"
            />
          </label>

          <label className="memories-field">
            <span>Story / Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write the memory behind this moment..."
              className="memories-input"
            />
          </label>

          {error && (
            <div role="alert" className="memories-alert">
              {error}
            </div>
          )}

          <div className="memories-modal__footer">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting || !file || !title.trim()}>
              {submitting ? <Loader2 size={16} className="spin" /> : <Upload size={16} />}
              {submitting ? 'Uploading to MEGA...' : 'Save Memory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
