import { useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { formatBytes } from '../../../utils/formatters.js';

export function MegaMediaViewerModal({ item, streamUrl, downloadUrl, onClose, onDelete }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!item) return null;

  async function handleDelete(permanent) {
    setDeleting(true);
    try {
      await onDelete(item.nodeId, permanent);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mega-modal-backdrop" role="dialog" aria-modal="true" aria-label={item.name}>
      <div className="glass-card mega-viewer-modal">
        <div className="mega-modal__header">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.name}
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {String(item.path || '').replace(/^\/?MEGA(?=\/|$)/i, 'Drive')} • {formatBytes(item.size)}
              {item.timestamp ? ` • ${new Date(item.timestamp).toLocaleDateString()}` : ''}
            </span>
          </div>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close viewer">
            <X size={18} />
          </button>
        </div>

        <div className="mega-viewer-stage">
          {item.mediaType === 'image' && streamUrl ? (
            <img src={streamUrl} alt={item.name} />
          ) : item.mediaType === 'video' && streamUrl ? (
            <video src={streamUrl} controls autoPlay playsInline />
          ) : (
            <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>
              Preview unavailable for this file type. Use Download below.
            </div>
          )}
        </div>

        <div className="mega-modal__footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {downloadUrl && (
              <a href={downloadUrl} download={item.name} className="btn-primary">
                <Download size={16} />
                Download
              </a>
            )}
          </div>

          {!confirmingDelete ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setConfirmingDelete(true)}
              style={{ color: 'var(--status-danger)' }}
            >
              <Trash2 size={16} />
              Delete
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-ghost"
                disabled={deleting}
                onClick={() => handleDelete(false)}
              >
                Move to Bin
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={deleting}
                onClick={() => handleDelete(true)}
                style={{ color: 'var(--status-danger)' }}
              >
                Permanent Delete
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
