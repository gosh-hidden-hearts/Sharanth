import { useState } from 'react';
import { Cloud, CloudOff, FolderSync, KeyRound, Loader2, PlugZap } from 'lucide-react';
import { formatBytes } from '../../../utils/formatters.js';

export function MegaConnectionBar({
  status,
  busy,
  onConnect,
  onDisconnect,
  onBootstrapFolders,
  onRefresh,
}) {
  const [otp, setOtp] = useState('');
  const [showOtp, setShowOtp] = useState(false);

  const connected = Boolean(status?.connected);
  const configured = Boolean(status?.configured);
  const quota = status?.quota;

  return (
    <section className="glass-card mega-connection-bar">
      <div className="mega-connection-bar__info">
        <div className="mega-connection-bar__badge-row">
          <span
            className={`pill-badge ${
              connected ? 'mega-badge--connected' : 'mega-badge--disconnected'
            }`}
          >
            {connected ? <Cloud size={14} /> : <CloudOff size={14} />}
            {connected
              ? 'Drive Connected'
              : configured
                ? 'Drive Disconnected'
                : 'Drive Setup Needed'}
          </span>
          {status?.accountMask && (
            <span className="mega-account-mask">{status.accountMask}</span>
          )}
        </div>
        <h1 className="mega-title">Cloud Drive</h1>
        <p className="mega-subtitle">
          Explore your shared folders, photos, videos, and private uploads in one place.
        </p>
        {quota?.spaceTotal && (
          <div className="mega-quota">
            Storage used: {formatBytes(quota.spaceUsed || 0)} / {formatBytes(quota.spaceTotal)}
          </div>
        )}
      </div>

      <div className="mega-connection-bar__actions">
        {!connected ? (
          <>
            {showOtp && (
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="2FA Code (optional)"
                className="mega-input mega-input--compact"
              />
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowOtp((prev) => !prev)}
              title="Enter 2FA verification code if enabled"
            >
              <KeyRound size={16} />
              2FA
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy || !configured}
              onClick={() => onConnect(otp)}
            >
              {busy ? <Loader2 size={16} className="spin" /> : <PlugZap size={16} />}
              Connect Drive
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={onBootstrapFolders}
            >
              <FolderSync size={16} />
              Sync Couple Folders
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={onRefresh}>
              Refresh
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={onDisconnect}>
              Disconnect
            </button>
          </>
        )}
      </div>
    </section>
  );
}
