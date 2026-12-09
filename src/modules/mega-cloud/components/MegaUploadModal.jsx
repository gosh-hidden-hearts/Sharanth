import { useEffect, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { formatBytes } from '../../../utils/formatters.js';

export function MegaUploadModal({ open, currentPath, folderMap, onClose, onUpload }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [targetFolder, setTargetFolder] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const folderOptions = Array.from(
    new Set([
      ...(currentPath ? [currentPath] : []),
      ...Object.values(folderMap || {}),
    ])
  );

  useEffect(() => {
    if (open) {
      setTargetFolder(currentPath || folderMap?.sharedPhotos || 'MEGA/SHARED/PHOTOS');
      setError('');
    }
  }, [open, currentPath, folderMap]);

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

  async function handleConfirm(event) {
    event.preventDefault();
    if (!file) {
      setError('Select a photo or video first.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      await onUpload({ file, folderPath: targetFolder });
      setFile(null);
      onClose();
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mega-modal-backdrop" role="dialog" aria-modal="true" aria-label="Upload to Cloud Drive">
      <div className="glass-card mega-modal">
        <div className="mega-modal__header">
          <h2>Upload File</h2>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="mega-modal__form">
          <label className="mega-field">
            <span>Select Photo or Video</span>
            <input
              type="file"
              accept="image/*,video/*,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mega-file-input"
            />
          </label>

          {file && (
            <div className="mega-upload-preview">
              {file.type.startsWith('image/') && previewUrl && (
                <img src={previewUrl} alt="Upload preview" />
              )}
              {file.type.startsWith('video/') && previewUrl && (
                <video src={previewUrl} controls muted />
              )}
              <div className="mega-upload-preview__meta">
                <strong>{file.name}</strong>
                <span>{formatBytes(file.size)}</span>
              </div>
            </div>
          )}

          <label className="mega-field">
            <span>Target Folder</span>
            <select
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              className="mega-input"
            >
              {folderOptions.map((pathOption) => (
                <option key={pathOption} value={pathOption}>
                  {pathOption.replace(/^MEGA\//i, '')}
                </option>
              ))}
            </select>
          </label>

          {error && (
            <div role="alert" className="mega-alert mega-alert--error">
              {error}
            </div>
          )}

          <div className="mega-modal__footer">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={uploading}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={uploading || !file}>
              {uploading ? <Loader2 size={16} className="spin" /> : <Upload size={16} />}
              {uploading ? 'Encrypting & Uploading...' : 'Confirm Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
