import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { appConfig } from '../../config/appConfig.js';
import { safetyLockerService } from './services/safetyLockerService.js';
import { decryptVaultPayload, encryptVaultPayload } from './services/vaultCrypto.js';
import { VAULT_CATEGORIES, VaultRecordModal } from './components/VaultRecordModal.jsx';
import './styles/safetyLocker.css';

const AUTO_LOCK_MS = 5 * 60 * 1000;

export default function SafetyLockerModule() {
  const [passphrase, setPassphrase] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [rawRecords, setRawRecords] = useState([]);
  const [decryptedRecords, setDecryptedRecords] = useState([]);
  const [revealedIds, setRevealedIds] = useState({});
  const [recheckTarget, setRecheckTarget] = useState(null);
  const [recheckInput, setRecheckInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [error, setError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const idleTimerRef = useRef(null);

  const lockVault = useCallback((reason = '') => {
    setUnlocked(false);
    setPassphrase('');
    setUnlockInput('');
    setDecryptedRecords([]);
    setRevealedIds({});
    setRecheckTarget(null);
    setRecheckInput('');
    setEditingRecord(null);
    setModalOpen(false);
    if (reason) setStatusNotice(reason);
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (!unlocked) return;
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      lockVault('Safety Locker auto-locked after 5 minutes of inactivity.');
    }, AUTO_LOCK_MS);
  }, [unlocked, lockVault]);

  useEffect(() => {
    if (!unlocked) return undefined;
    resetIdleTimer();
    const events = ['pointerdown', 'keydown'];
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer));
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [unlocked, resetIdleTimer]);

  const fetchAndDecrypt = useCallback(async (activePassphrase) => {
    if (!appConfig.isBackendConfigured) {
      setConfigured(false);
      throw new Error('Backend vault service is currently unavailable.');
    }
    setBusy(true);
    setError('');
    try {
      const res = await safetyLockerService.listRecords();
      setConfigured(Boolean(res?.configured));
      const rows = res?.items || [];
      setRawRecords(rows);

      const results = await Promise.all(
        rows.map(async (row) => {
          try {
            const decrypted = await decryptVaultPayload(row, activePassphrase);
            return { ...row, decrypted, decryptError: false };
          } catch {
            return { ...row, decrypted: null, decryptError: true };
          }
        })
      );

      if (rows.length > 0 && results.every((r) => r.decryptError)) {
        throw new Error('Incorrect vault passphrase — unable to decrypt any stored records.');
      }

      setDecryptedRecords(results);
      setPassphrase(activePassphrase);
      setUnlocked(true);
      setUnlockInput('');
    } catch (err) {
      if (err?.status === 503 || !appConfig.isBackendConfigured) {
        setConfigured(false);
      }
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);

  async function handleUnlockSubmit(event) {
    event.preventDefault();
    setStatusNotice('');
    if (unlockInput.length < 6) {
      setError('Enter a vault passphrase of at least 6 characters.');
      return;
    }
    try {
      await fetchAndDecrypt(unlockInput);
    } catch (err) {
      setError(err.message || 'Unable to unlock Safety Locker.');
    }
  }

  async function handleSaveRecord({ id, category, is_locked_sensitive, plainPayload }) {
    const encrypted = await encryptVaultPayload(plainPayload, passphrase);
    const body = {
      category,
      is_locked_sensitive,
      ...encrypted,
    };

    if (id) {
      await safetyLockerService.updateRecord(id, body);
    } else {
      await safetyLockerService.createRecord(body);
    }
    await fetchAndDecrypt(passphrase);
  }

  async function handleDeleteRecord(recordId) {
    await safetyLockerService.deleteRecord(recordId);
    await fetchAndDecrypt(passphrase);
  }

  async function handleRevealConfirm(event) {
    event.preventDefault();
    if (!recheckTarget) return;
    setError('');
    try {
      await decryptVaultPayload(recheckTarget, recheckInput);
      const targetId = recheckTarget.id;
      setRevealedIds((prev) => ({ ...prev, [targetId]: true }));
      setRecheckTarget(null);
      setRecheckInput('');
      setTimeout(() => {
        setRevealedIds((prev) => ({ ...prev, [targetId]: false }));
      }, 30000);
    } catch {
      setError('Secondary authentication failed: passphrase mismatch.');
    }
  }

  async function handleCopySecret(secretValue) {
    if (!secretValue || !navigator.clipboard) return;
    await navigator.clipboard.writeText(secretValue);
    setStatusNotice('Secret copied to clipboard.');
  }

  const visibleRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    return decryptedRecords.filter((rec) => {
      if (categoryFilter !== 'all' && rec.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        rec.decrypted?.title?.toLowerCase().includes(term) ||
        rec.decrypted?.username?.toLowerCase().includes(term) ||
        rec.decrypted?.notes?.toLowerCase().includes(term)
      );
    });
  }, [decryptedRecords, categoryFilter, search]);

  return (
    <div className="vault-page">
      <header className="glass-card vault-header">
        <div>
          <h1>Safety Locker</h1>
          <p>
            Private encrypted vault for your personal notes, sensitive details, and saved passwords.
          </p>
        </div>
        {unlocked && (
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              disabled={!configured}
              onClick={() => {
                setEditingRecord(null);
                setModalOpen(true);
              }}
            >
              <Plus size={16} />
              Add Record
            </button>
            <button type="button" className="btn-ghost" onClick={() => lockVault('Vault locked.')}>
              <Lock size={16} />
              Lock Vault
            </button>
          </div>
        )}
      </header>

      {statusNotice && (
        <div role="status" className="pill-badge" style={{ justifySelf: 'start' }}>
          <ShieldCheck size={14} />
          {statusNotice}
        </div>
      )}

      {error && (
        <div role="alert" className="vault-alert">
          {error}
        </div>
      )}

      {!appConfig.isBackendConfigured && !unlocked && (
        <div role="status" className="glass-card" style={{ padding: '1rem 1.25rem', color: 'var(--status-warning)' }}>
          Backend vault service is currently unavailable. Cloud records cannot be unlocked or stored until the backend server is configured.
        </div>
      )}

      {!unlocked ? (
        <form onSubmit={handleUnlockSubmit} className="glass-card vault-lock-screen">
          <div className="vault-lock-icon">
            <LockKeyhole size={26} />
          </div>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.65rem' }}>
            Safety Locker is Locked
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Enter your personal Locker Passphrase to unlock your private records.
            Your passphrase stays strictly on your device.
          </p>
          <input
            type="password"
            required
            minLength={6}
            value={unlockInput}
            onChange={(e) => setUnlockInput(e.target.value)}
            placeholder="Enter Vault Passphrase (min 6 chars)..."
            className="vault-input"
          />
          <button type="submit" className="btn-primary" disabled={busy}>
            <Unlock size={16} />
            {busy ? 'Deriving Key & Decrypting...' : 'Unlock Safety Locker'}
          </button>
        </form>
      ) : (
        <>
          {!configured && (
            <div className="glass-card" style={{ padding: '1rem 1.25rem', color: 'var(--status-warning)' }}>
              Cloud vault storage is not ready yet, so new records cannot be saved remotely right now.
            </div>
          )}

          <div className="glass-card vault-toolbar">
            <div className="vault-categories">
              <button
                type="button"
                className={`vault-chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setCategoryFilter('all')}
              >
                All ({rawRecords.length})
              </button>
              {VAULT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`vault-chip ${categoryFilter === cat.id ? 'is-active' : ''}`}
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search decrypted records..."
              className="vault-input"
              style={{ minWidth: 220 }}
            />
          </div>

          {visibleRecords.length === 0 ? (
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No encrypted records match your current filter.
            </div>
          ) : (
            <div className="vault-grid">
              {visibleRecords.map((rec) => {
                const isRevealed = !rec.is_locked_sensitive || Boolean(revealedIds[rec.id]);
                return (
                  <article key={rec.id} className="glass-card vault-card">
                    <div className="vault-card__top">
                      <div>
                        <span className="pill-badge" style={{ marginBottom: '0.45rem' }}>
                          {rec.category}
                        </span>
                        <h3 className="vault-card__title">
                          {rec.decryptError ? 'Locked with another passphrase' : rec.decrypted?.title}
                        </h3>
                      </div>
                    </div>

                    {!rec.decryptError && (
                      <div className="vault-secret-box">
                        {rec.decrypted?.username && <div>Login: {rec.decrypted.username}</div>}
                        {rec.decrypted?.password && (
                          <div>
                            Password: {isRevealed ? rec.decrypted.password : '••••••••••••'}
                          </div>
                        )}
                        {rec.decrypted?.url && <div>URL: {rec.decrypted.url}</div>}
                        {rec.decrypted?.notes && (
                          <div>{isRevealed ? rec.decrypted.notes : 'Protected note — unlock to read.'}</div>
                        )}
                      </div>
                    )}

                    <div className="vault-card__actions">
                      {rec.is_locked_sensitive && !rec.decryptError && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            if (isRevealed) {
                              setRevealedIds((prev) => ({ ...prev, [rec.id]: false }));
                            } else {
                              setRecheckTarget(rec);
                              setRecheckInput('');
                            }
                          }}
                        >
                          {isRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                          {isRevealed ? 'Hide' : 'Reveal'}
                        </button>
                      )}
                      {isRevealed && rec.decrypted?.password && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleCopySecret(rec.decrypted.password)}
                        >
                          <Copy size={15} />
                          Copy
                        </button>
                      )}
                      {!rec.decryptError && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            setEditingRecord(rec);
                            setModalOpen(true);
                          }}
                        >
                          <Edit3 size={15} />
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => handleDeleteRecord(rec.id)}
                        style={{ color: 'var(--status-danger)' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {recheckTarget && (
        <div className="vault-modal-backdrop" role="dialog" aria-modal="true" aria-label="Verify Passphrase">
          <form onSubmit={handleRevealConfirm} className="glass-card vault-modal" style={{ maxWidth: 420 }}>
            <div className="vault-modal__header">
              <h2>Confirm Locker Passphrase</h2>
              <button
                type="button"
                className="mobile-icon-btn"
                onClick={() => setRecheckTarget(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Additional authentication required before revealing{' '}
              <strong>{recheckTarget.decrypted?.title || 'this record'}</strong>.
            </p>
            <input
              type="password"
              required
              autoFocus
              value={recheckInput}
              onChange={(e) => setRecheckInput(e.target.value)}
              placeholder="Re-enter vault passphrase..."
              className="vault-input"
            />
            <div className="vault-modal__footer">
              <button type="button" className="btn-ghost" onClick={() => setRecheckTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Reveal for 30s
              </button>
            </div>
          </form>
        </div>
      )}

      <VaultRecordModal
        open={modalOpen}
        editingRecord={editingRecord}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveRecord}
      />
    </div>
  );
}
