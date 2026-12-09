import { useCallback, useEffect, useState } from 'react';
import {
  CalendarRange,
  Cloud,
  Edit3,
  Film,
  FolderPlus,
  Heart,
  Images,
  LayoutGrid,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { buildMediaStreamUrl, megaApi } from '../../services/mega/megaApi.js';
import { memoriesService } from './services/memoriesService.js';
import { MemoryUploadModal } from './components/MemoryUploadModal.jsx';
import { MemoryViewerModal } from './components/MemoryViewerModal.jsx';
import { MemoryEditModal } from './components/MemoryEditModal.jsx';
import './styles/memories.css';

function preserveExtFilename(newTitle, existingFilename) {
  const dotIdx = (existingFilename || '').lastIndexOf('.');
  const ext = dotIdx > 0 ? existingFilename.slice(dotIdx) : '';
  const cleaned = newTitle.trim().replace(/[\\/:*?"<>|]+/g, '_');
  if (!ext || cleaned.toLowerCase().endsWith(ext.toLowerCase())) return cleaned;
  return `${cleaned}${ext}`;
}

export default function MemoriesModule() {
  const [albums, setAlbums] = useState([]);
  const [memories, setMemories] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(24);
  const [unsavedMegaCount, setUnsavedMegaCount] = useState(0);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [megaConnected, setMegaConnected] = useState(false);
  const [megaError, setMegaError] = useState('');
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [mediaType, setMediaType] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [activeMemory, setActiveMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [albumsRes, memoriesRes] = await Promise.all([
        memoriesService.listAlbums(),
        memoriesService.listMemories({
          albumId: selectedAlbum,
          source: sourceFilter,
          search,
          from: fromDate,
          to: toDate,
          mediaType,
          favoritesOnly,
          page,
          limit: 24,
        }),
      ]);

      setSupabaseConfigured(Boolean(memoriesRes?.supabaseConfigured));
      setMegaConnected(Boolean(memoriesRes?.megaConnected));
      setMegaError(memoriesRes?.megaError || '');
      setConfigured(Boolean(memoriesRes?.configured || albumsRes?.configured));
      setAlbums(albumsRes?.items || []);
      setMemories(memoriesRes?.items || []);
      setTotal(Number(memoriesRes?.total || 0));
      setLimit(Number(memoriesRes?.limit || 24));
      setUnsavedMegaCount(Number(memoriesRes?.unsavedMegaCount || 0));
    } catch (err) {
      setError(err.message || 'Unable to load Memories right now.');
    } finally {
      setLoading(false);
    }
  }, [selectedAlbum, sourceFilter, search, fromDate, toDate, mediaType, favoritesOnly, page]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateCategory(event) {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    setCreatingAlbum(true);
    setError('');
    try {
      await memoriesService.createAlbum({ name: newCategoryName.trim() });
      setNewCategoryName('');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to create memory category.');
    } finally {
      setCreatingAlbum(false);
    }
  }

  async function handleUploadMemory(formData) {
    await memoriesService.uploadMemory(formData);
    await loadAll();
  }

  async function handleSyncAllMega() {
    setSyncing(true);
    setError('');
    try {
      await memoriesService.syncAllMega();
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to sync MEGA media into Supabase.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleSaveOrEditMemory(memory, formPayload) {
    if (memory.isSaved === false) {
      const nodeId = memory.memory_files?.[0]?.mega_node_id;
      const res = await memoriesService.importMegaMemory({
        nodeId,
        ...formPayload,
      });
      if (activeMemory?.id === memory.id && res?.memory) {
        setActiveMemory(res.memory);
      }
    } else {
      const res = await memoriesService.updateMemory(memory.id, formPayload);
      if (activeMemory?.id === memory.id && res?.memory) {
        setActiveMemory(res.memory);
      }
    }
    await loadAll();
  }

  async function handleRenameMegaOnly(nodeId, newTitle, existingFilename) {
    const nextName = preserveExtFilename(newTitle, existingFilename);
    await megaApi.renameFile(nodeId, nextName);
    await loadAll();
  }

  async function handleToggleFavorite(memory) {
    if (!memory.isSaved) return;
    const res = await memoriesService.updateMemory(memory.id, {
      is_favorite: !memory.is_favorite,
    });
    if (res?.memory) {
      setActiveMemory(res.memory);
    }
    await loadAll();
  }

  async function handleDeleteMemory(memory, deleteMega) {
    if (memory.isSaved === false) {
      const nodeId = memory.memory_files?.[0]?.mega_node_id;
      if (nodeId) {
        await megaApi.deleteFile(nodeId, false);
      }
    } else {
      await memoriesService.deleteMemory(memory.id, deleteMega);
    }
    await loadAll();
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="memories-page">
      <header className="glass-card memories-header">
        <div>
          <h1>Memories</h1>
          <p>
            All photos &amp; videos from your MEGA Cloud drive alongside your saved couple albums and
            timeline moments.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {supabaseConfigured && unsavedMegaCount > 0 && (
            <button
              type="button"
              className="btn-ghost"
              disabled={syncing}
              onClick={handleSyncAllMega}
            >
              <RefreshCw size={16} />
              {syncing ? 'Saving MEGA Media...' : `Save All MEGA (${unsavedMegaCount})`}
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={!supabaseConfigured}
            onClick={() => setUploadOpen(true)}
            title={
              supabaseConfigured
                ? 'Upload a new photo or video memory'
                : 'Configure Supabase to upload new titled memories here (or upload via MEGA Cloud)'
            }
          >
            <Plus size={16} />
            Add Memory
          </button>
        </div>
      </header>

      {(megaConnected || megaError) && (
        <div
          className="glass-card"
          style={{
            padding: '0.85rem 1.15rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
            fontSize: '0.86rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
            <Cloud size={16} color="var(--accent-lavender)" />
            {megaConnected
              ? `Live MEGA Cloud connected • ${total} total media memories (${unsavedMegaCount} awaiting caption/album save)`
              : `MEGA Cloud notice: ${megaError}`}
          </span>
          {!supabaseConfigured && megaConnected && (
            <span style={{ color: 'var(--status-warning)', fontSize: '0.8rem' }}>
              Add Supabase keys in backend/.env to save captions &amp; albums
            </span>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="memories-alert">
          {error}
        </div>
      )}

      {!configured && !loading && (
        <div className="glass-card memories-empty">
          <Images size={28} color="var(--accent-lavender)" />
          <strong>Backend / Cloud Configuration Pending</strong>
          <span>
            Ensure the backend server is running and configured in <code>backend/.env</code> to load
            your MEGA Cloud photos, videos, and saved Memories.
          </span>
        </div>
      )}

      <div className="memories-albums-strip" aria-label="Memory Source and Categories">
        {supabaseConfigured && (
          <>
            <button
              type="button"
              className={`memories-chip ${sourceFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setSourceFilter('all');
                setPage(1);
              }}
            >
              All ({total})
            </button>
            <button
              type="button"
              className={`memories-chip ${sourceFilter === 'saved' ? 'is-active' : ''}`}
              onClick={() => {
                setSourceFilter('saved');
                setPage(1);
              }}
            >
              Saved Memories
            </button>
            <button
              type="button"
              className={`memories-chip ${sourceFilter === 'unsaved' ? 'is-active' : ''}`}
              onClick={() => {
                setSourceFilter('unsaved');
                setPage(1);
              }}
            >
              MEGA Unsaved ({unsavedMegaCount})
            </button>
          </>
        )}

        {albums.length > 0 && (
          <>
            <button
              type="button"
              className={`memories-chip ${selectedAlbum === '' ? 'is-active' : ''}`}
              onClick={() => {
                setSelectedAlbum('');
                setPage(1);
              }}
            >
              All Categories
            </button>
            {albums.map((album) => (
              <button
                key={album.id}
                type="button"
                className={`memories-chip ${selectedAlbum === album.id ? 'is-active' : ''}`}
                onClick={() => {
                  setSelectedAlbum(album.id);
                  setPage(1);
                }}
              >
                {album.name}
              </button>
            ))}
          </>
        )}
      </div>

      <div className="glass-card memories-filters">
        <div className="memories-filters__group">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search captions, filenames, places..."
            className="memories-input"
            style={{ flex: '1 1 180px' }}
          />
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="memories-input"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="memories-input"
          />
          <select
            aria-label="Media type filter"
            value={mediaType}
            onChange={(e) => {
              setMediaType(e.target.value);
              setPage(1);
            }}
            className="memories-input"
          >
            <option value="all">Photos &amp; Videos</option>
            <option value="image">Photos Only</option>
            <option value="video">Videos Only</option>
          </select>
          {supabaseConfigured && (
            <button
              type="button"
              className={`memories-chip ${favoritesOnly ? 'is-active' : ''}`}
              onClick={() => {
                setFavoritesOnly((prev) => !prev);
                setPage(1);
              }}
            >
              <Heart size={13} style={{ marginRight: '0.3rem', verticalAlign: 'middle' }} />
              Favourites
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            className={`memories-chip ${viewMode === 'grid' ? 'is-active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid size={14} style={{ marginRight: '0.3rem', verticalAlign: 'middle' }} />
            Grid
          </button>
          <button
            type="button"
            className={`memories-chip ${viewMode === 'timeline' ? 'is-active' : ''}`}
            onClick={() => setViewMode('timeline')}
          >
            <CalendarRange size={14} style={{ marginRight: '0.3rem', verticalAlign: 'middle' }} />
            Timeline
          </button>
        </div>
      </div>

      {supabaseConfigured && (
        <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Create custom memory category..."
            className="memories-input"
            maxLength={80}
          />
          <button type="submit" className="btn-ghost" disabled={creatingAlbum || !newCategoryName.trim()}>
            <FolderPlus size={16} />
            Add Category
          </button>
        </form>
      )}

      {loading ? (
        <div className="glass-card memories-empty">Loading memories &amp; MEGA media...</div>
      ) : memories.length === 0 ? (
        <div className="glass-card memories-empty">
          <Images size={28} color="var(--accent-pink)" />
          <strong>No memories recorded yet</strong>
          <span>Capture your first photo or video memory or connect MEGA Cloud to begin.</span>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="memories-timeline">
          {memories.map((memory) => {
            const lead = memory.memory_files?.[0];
            const thumb =
              lead?.media_type === 'image' && lead.streamPath
                ? buildMediaStreamUrl(lead.streamPath, { preview: true })
                : '';
            return (
              <div key={memory.id} className="glass-card glass-card--interactive timeline-entry">
                <button
                  type="button"
                  onClick={() => setActiveMemory(memory)}
                  style={{ all: 'unset', cursor: 'pointer', display: 'block' }}
                >
                  <div className="timeline-entry__thumb">
                    {thumb ? (
                      <img src={thumb} alt={memory.title} loading="lazy" />
                    ) : lead?.media_type === 'video' ? (
                      <Film size={22} />
                    ) : (
                      <Images size={22} />
                    )}
                  </div>
                </button>
                <div>
                  <div className="memory-card__meta">
                    <span>{memory.memory_date}</span>
                    <span>
                      {memory.memory_albums?.name || (memory.isSaved === false ? 'MEGA Drive' : 'Shared')}
                    </span>
                  </div>
                  <h3 className="memory-card__title">{memory.title}</h3>
                  {memory.caption && <p className="memory-card__caption">{memory.caption}</p>}
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 32, padding: '0.25rem 0.65rem', fontSize: '0.78rem' }}
                      onClick={() => setEditingMemory(memory)}
                    >
                      <Edit3 size={13} />
                      {memory.isSaved === false && supabaseConfigured ? 'Save & Edit' : 'Edit'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="memories-grid">
          {memories.map((memory) => {
            const lead = memory.memory_files?.[0];
            const thumb =
              lead?.media_type === 'image' && lead.streamPath
                ? buildMediaStreamUrl(lead.streamPath, { preview: true })
                : '';
            return (
              <article key={memory.id} className="glass-card glass-card--interactive memory-card">
                <button
                  type="button"
                  onClick={() => setActiveMemory(memory)}
                  style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}
                >
                  <div className="memory-card__media">
                    {thumb ? (
                      <img src={thumb} alt={memory.title} loading="lazy" />
                    ) : lead?.media_type === 'video' ? (
                      <Film size={30} />
                    ) : (
                      <Images size={30} />
                    )}
                    {memory.is_favorite && (
                      <span className="memory-card__fav">
                        <Heart size={14} fill="currentColor" />
                      </span>
                    )}
                  </div>
                </button>
                <div className="memory-card__body">
                  <div className="memory-card__meta">
                    <span>{memory.memory_date}</span>
                    <span>
                      {memory.memory_albums?.name || (memory.isSaved === false ? 'MEGA' : 'Memory')}
                    </span>
                  </div>
                  <h3 className="memory-card__title">{memory.title}</h3>
                  {memory.caption && <p className="memory-card__caption">{memory.caption}</p>}
                  <div style={{ marginTop: '0.35rem', display: 'flex', justifyContent: 'space-between', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 32, padding: '0.25rem 0.65rem', fontSize: '0.78rem' }}
                      onClick={() => setEditingMemory(memory)}
                    >
                      <Edit3 size={13} />
                      {memory.isSaved === false && supabaseConfigured ? 'Save / Edit' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 32, padding: '0.25rem 0.65rem', fontSize: '0.78rem' }}
                      onClick={() => setActiveMemory(memory)}
                    >
                      View
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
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

      <MemoryUploadModal
        open={uploadOpen}
        albums={albums}
        onClose={() => setUploadOpen(false)}
        onSubmit={handleUploadMemory}
      />

      <MemoryViewerModal
        memory={activeMemory}
        supabaseConfigured={supabaseConfigured}
        streamUrl={
          activeMemory?.memory_files?.[0]?.streamPath
            ? buildMediaStreamUrl(activeMemory.memory_files[0].streamPath)
            : ''
        }
        downloadUrl={
          activeMemory?.memory_files?.[0]?.streamPath
            ? buildMediaStreamUrl(activeMemory.memory_files[0].streamPath, { download: true })
            : ''
        }
        onClose={() => setActiveMemory(null)}
        onEdit={(mem) => setEditingMemory(mem)}
        onToggleFavorite={handleToggleFavorite}
        onDelete={handleDeleteMemory}
      />

      <MemoryEditModal
        memory={editingMemory}
        albums={albums}
        supabaseConfigured={supabaseConfigured}
        onClose={() => setEditingMemory(null)}
        onSave={handleSaveOrEditMemory}
        onRenameMegaOnly={handleRenameMegaOnly}
      />
    </div>
  );
}
