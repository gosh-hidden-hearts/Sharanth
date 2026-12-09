import { useCallback, useEffect, useState } from 'react';
import { FileText, Film, Folder, Image as ImageIcon, Loader2, Search, Upload } from 'lucide-react';
import { buildMediaStreamUrl, megaApi } from '../../services/mega/megaApi.js';
import { formatBytes } from '../../utils/formatters.js';
import { MegaConnectionBar } from './components/MegaConnectionBar.jsx';
import { MegaFolderBar } from './components/MegaFolderBar.jsx';
import { MegaUploadModal } from './components/MegaUploadModal.jsx';
import { MegaMediaViewerModal } from './components/MegaMediaViewerModal.jsx';
import './styles/megaCloud.css';

export default function MegaCloudModule() {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [filesData, setFilesData] = useState({ items: [], total: 0, limit: 24 });
  const [streamTokens, setStreamTokens] = useState({});
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const loadFiles = useCallback(async () => {
    setLoadingFiles(true);
    setError('');
    try {
      const res = await megaApi.listFiles({
        folderPath: currentPath,
        search,
        type: typeFilter,
        sort,
        page,
        limit: 24,
      });
      setFilesData(res);

      const mediaItems = (res.items || []).filter(
        (item) => !item.directory && (item.mediaType === 'image' || item.mediaType === 'video')
      );
      if (mediaItems.length > 0) {
        const tokenResults = await Promise.allSettled(
          mediaItems.map(async (item) => {
            const tokenRes = await megaApi.getStreamToken(item.nodeId);
            return [item.nodeId, tokenRes.streamPath];
          })
        );
        const tokenMap = {};
        for (const r of tokenResults) {
          if (r.status === 'fulfilled') {
            tokenMap[r.value[0]] = r.value[1];
          }
        }
        setStreamTokens(tokenMap);
      } else {
        setStreamTokens({});
      }
    } catch (err) {
      setError(err.message || 'Unable to list files from MEGA Cloud.');
    } finally {
      setLoadingFiles(false);
    }
  }, [currentPath, search, typeFilter, sort, page]);

  const loadStatus = useCallback(async () => {
    setError('');
    try {
      const nextStatus = await megaApi.getStatus();
      setStatus(nextStatus);
      return nextStatus;
    } catch (err) {
      setStatus(null);
      setError(err.message || 'Backend MEGA service is currently unreachable.');
      return null;
    }
  }, []);

  useEffect(() => {
    loadStatus().then((st) => {
      if (st?.connected) {
        loadFiles();
      }
    });
  }, [loadStatus]);

  useEffect(() => {
    if (status?.connected) {
      loadFiles();
    }
  }, [status?.connected, loadFiles]);

  async function handleConnect(secondFactorCode) {
    setBusy(true);
    setError('');
    try {
      const nextStatus = await megaApi.connect(secondFactorCode);
      setStatus(nextStatus);
    } catch (err) {
      setError(err.message || 'Failed to authenticate MEGA account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    setError('');
    try {
      const nextStatus = await megaApi.disconnect();
      setStatus(nextStatus);
      setFilesData({ items: [], total: 0, limit: 24 });
      setStreamTokens({});
    } finally {
      setBusy(false);
    }
  }

  async function handleBootstrapFolders() {
    setBusy(true);
    setError('');
    try {
      await megaApi.bootstrapFolders();
      await loadFiles();
    } catch (err) {
      setError(err.message || 'Failed to bootstrap MEGA folders.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFolder(folderPath) {
    setError('');
    await megaApi.createFolder(folderPath);
    await loadFiles();
  }

  async function handleUpload({ file, folderPath }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folderPath', folderPath);
    await megaApi.uploadFile(formData);
    await loadFiles();
  }

  async function handleDelete(nodeId, permanent) {
    await megaApi.deleteFile(nodeId, permanent);
    await loadFiles();
  }

  function handleNodeClick(item) {
    if (item.directory) {
      const nextPath = item.path.replace(/^\/+/, '');
      setCurrentPath(nextPath);
      setPage(1);
      return;
    }
    setSelectedItem(item);
  }

  const totalPages = Math.max(1, Math.ceil((filesData.total || 0) / (filesData.limit || 24)));

  return (
    <div className="mega-page">
      <MegaConnectionBar
        status={status}
        busy={busy}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onBootstrapFolders={handleBootstrapFolders}
        onRefresh={loadFiles}
      />

      {error && (
        <div role="alert" className="mega-alert mega-alert--error">
          {error}
        </div>
      )}

      {status && !status.configured && (
        <div className="glass-card mega-empty">
          <strong>MEGA Credentials Pending in Backend Environment</strong>
          <span>
            Add <code>MEGA_EMAIL</code> and <code>MEGA_PASSWORD</code> to{' '}
            <code>backend/.env</code> and restart the backend server to connect your real MEGA drive.
          </span>
        </div>
      )}

      {status?.connected && (
        <>
          <MegaFolderBar
            currentPath={currentPath}
            folderMap={status.folderMap}
            connected={status.connected}
            onNavigate={(path) => {
              setCurrentPath(path);
              setPage(1);
            }}
            onCreateFolder={handleCreateFolder}
          />

          <div className="glass-card mega-toolbar">
            <div className="mega-toolbar__filters">
              <div style={{ position: 'relative', flex: '1 1 200px' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '0.8rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search MEGA files..."
                  className="mega-input"
                  style={{ width: '100%', paddingLeft: '2.2rem' }}
                />
              </div>

              <select
                aria-label="Filter by media type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="mega-input"
              >
                <option value="all">All Types</option>
                <option value="folder">Folders</option>
                <option value="image">Photos</option>
                <option value="video">Videos</option>
              </select>

              <select
                aria-label="Sort files"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="mega-input"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="name_asc">Name A–Z</option>
                <option value="name_desc">Name Z–A</option>
                <option value="size_desc">Largest First</option>
                <option value="size_asc">Smallest First</option>
              </select>
            </div>

            <button type="button" className="btn-primary" onClick={() => setUploadOpen(true)}>
              <Upload size={16} />
              Upload to MEGA
            </button>
          </div>

          {loadingFiles ? (
            <div className="glass-card mega-empty">
              <Loader2 size={24} className="spin" />
              <span>Loading encrypted MEGA nodes...</span>
            </div>
          ) : filesData.items?.length === 0 ? (
            <div className="glass-card mega-empty">
              <Folder size={28} color="var(--accent-lavender)" />
              <strong>No files found in this folder</strong>
              <span>
                Upload a photo/video or click Sync Couple Folders to initialize your shared hierarchy.
              </span>
            </div>
          ) : (
            <div className="mega-grid">
              {filesData.items.map((item) => {
                const streamPath = streamTokens[item.nodeId];
                const thumbUrl =
                  item.mediaType === 'image' && streamPath
                    ? buildMediaStreamUrl(streamPath, { preview: true })
                    : '';

                return (
                  <button
                    key={item.nodeId}
                    type="button"
                    onClick={() => handleNodeClick(item)}
                    className="glass-card glass-card--interactive mega-node-card"
                  >
                    <div className="mega-node-thumb">
                      {item.directory ? (
                        <Folder size={34} />
                      ) : thumbUrl ? (
                        <img src={thumbUrl} alt={item.name} loading="lazy" />
                      ) : item.mediaType === 'video' ? (
                        <Film size={32} />
                      ) : item.mediaType === 'image' ? (
                        <ImageIcon size={32} />
                      ) : (
                        <FileText size={32} />
                      )}
                    </div>
                    <div className="mega-node-body">
                      <div className="mega-node-name" title={item.name}>
                        {item.name}
                      </div>
                      <div className="mega-node-meta">
                        {item.directory ? 'Folder' : formatBytes(item.size)}
                        {item.timestamp ? ` • ${new Date(item.timestamp).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mega-pagination">
              <button
                type="button"
                className="btn-ghost"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-ghost"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      <MegaUploadModal
        open={uploadOpen}
        currentPath={currentPath}
        folderMap={status?.folderMap}
        onClose={() => setUploadOpen(false)}
        onUpload={handleUpload}
      />

      <MegaMediaViewerModal
        item={selectedItem}
        streamUrl={selectedItem ? buildMediaStreamUrl(streamTokens[selectedItem.nodeId]) : ''}
        downloadUrl={
          selectedItem
            ? buildMediaStreamUrl(streamTokens[selectedItem.nodeId], { download: true })
            : ''
        }
        onClose={() => setSelectedItem(null)}
        onDelete={handleDelete}
      />
    </div>
  );
}
