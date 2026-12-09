import { useEffect, useState } from 'react';
import { LockKeyhole, Save, X } from 'lucide-react';

export const VAULT_CATEGORIES = [
  { id: 'password', label: 'Password Vault' },
  { id: 'note', label: 'Private Note' },
  { id: 'personal_id', label: 'Personal Info / ID' },
  { id: 'private_text', label: 'Private Text Record' },
  { id: 'document', label: 'Important Record' },
];

export function VaultRecordModal({ open, editingRecord, onClose, onSave }) {
  const [category, setCategory] = useState('note');
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isLockedSensitive, setIsLockedSensitive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && editingRecord) {
      setCategory(editingRecord.category || 'note');
      setTitle(editingRecord.decrypted?.title || '');
      setUsername(editingRecord.decrypted?.username || '');
      setPassword(editingRecord.decrypted?.password || '');
      setUrl(editingRecord.decrypted?.url || '');
      setNotes(editingRecord.decrypted?.notes || '');
      setIsLockedSensitive(editingRecord.is_locked_sensitive !== false);
      setError('');
    } else if (open) {
      setCategory('note');
      setTitle('');
      setUsername('');
      setPassword('');
      setUrl('');
      setNotes('');
      setIsLockedSensitive(true);
      setError('');
    }
  }, [open, editingRecord]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave({
        id: editingRecord?.id || null,
        category,
        is_locked_sensitive: isLockedSensitive,
        plainPayload: {
          title: title.trim(),
          username: username.trim(),
          password,
          url: url.trim(),
          notes: notes.trim(),
          updatedAt: new Date().toISOString(),
        },
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to encrypt and save record.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vault-modal-backdrop" role="dialog" aria-modal="true" aria-label="Safety Locker Record">
      <div className="glass-card vault-modal">
        <div className="vault-modal__header">
          <h2>{editingRecord ? 'Edit Encrypted Record' : 'New Encrypted Record'}</h2>
          <button type="button" className="mobile-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="vault-modal__form">
          <div className="vault-form-row">
            <label className="vault-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="vault-input"
              >
                {VAULT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="vault-field">
              <span>Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bank PIN, Personal Diary..."
                className="vault-input"
              />
            </label>
          </div>

          {category === 'password' && (
            <>
              <div className="vault-form-row">
                <label className="vault-field">
                  <span>Username / Login ID</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="vault-input"
                  />
                </label>
                <label className="vault-field">
                  <span>Password / Secret</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="vault-input"
                  />
                </label>
              </div>
              <label className="vault-field">
                <span>Website / App URL</span>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="vault-input"
                />
              </label>
            </>
          )}

          <label className="vault-field">
            <span>Encrypted Notes / Sensitive Details</span>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add private notes or sensitive details (encrypted on your device)..."
              className="vault-input"
            />
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={isLockedSensitive}
              onChange={(e) => setIsLockedSensitive(e.target.checked)}
            />
            Require passphrase re-check before revealing secret values
          </label>

          {error && (
            <div role="alert" className="vault-alert">
              {error}
            </div>
          )}

          <div className="vault-modal__footer">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? <LockKeyhole size={16} /> : <Save size={16} />}
              {saving ? 'Encrypting...' : 'Encrypt & Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
