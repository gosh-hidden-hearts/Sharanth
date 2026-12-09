import { useCallback, useEffect, useState } from 'react';
import { CalendarRange, Film, FolderPlus, Heart, Images, LayoutGrid, Plus } from 'lucide-react';
import { buildMediaStreamUrl, megaApi } from '../../services/mega/megaApi.js';
import { memoriesService } from './services/memoriesService.js';
import { MemoryUploadModal } from './components/MemoryUploadModal.jsx';
import { MemoryViewerModal } from './components/MemoryViewerModal.jsx';
import './styles/memories.css';

export default function MemoriesModule() {
  const [albums, setAlbums] = useState([]);
  const [memories, setMemories] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [mediaType, setMediaType] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [streamTokens, setStreamTokens] = useState({});
  const [uploadOpen, setUploadOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [activeMemory, setActiveMemory] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [albumsRes, memoriesRes] = await Promise.all([
        memoriesService.listAlbums(),
        memoriesService.listMemories({
          albumId: selectedAlbum,
          search,
          from: fromDate,
          to: toDate,
          mediaType,
          favoritesOnly,
        }),
      ]);

      setConfigured(Boolean(albumsRes?.configured && memoriesRes?.configured));
      setAlbums(albumsRes?.items || []);
      const items = memoriesRes?.items || [];
      setMemories(items);

      const nodeIds = Array.from(
        new Set(items.flatMap((m) => (m.memory_files || []).map((f) => f.mega_node_id)).filter(Boolean))
      );

      if (nodeIds.length > 0) {
        const tokenResults = await Promise.allSettled(
          nodeIds.map(async (id) => {
            const res = await megaApi.getStreamToken(id);
            return [id, res.streamPath];
          })
        );
        const tokenMap = {};
        for (const r of tokenResults) {
          if (r.status === 'fulfilled') tokenMap[r.value[0]] = r.value[1];
        }
        setStreamTokens(tokenMap);
      } else {
        setStreamTokens({});
      }
    } catch (err) {
      setError(err.message || 'Unable to load Memories right now.');
    } finally {
      setLoading(false);
    }
  }, [selectedAlbum, search, fromDate, toDate, mediaType, favoritesOnly]);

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

  async function handleToggleFavorite(memory) {
    const res = await memoriesService.updateMemory(memory.id, {
      is_favorite: !memory.is_favorite,
    });
    if (res?.memory) {
      setActiveMemory(res.memory);
    }
    await loadAll();
  }

  async function handleDeleteMemory(id, deleteMega) {
    await memoriesService.deleteMemory(id, deleteMega);
    await loadAll();
  }

  return (
    <div className="memories-page">
      <header className="glass-card memories-header">
        <div>
          <h1>Memories</h1>
          <p>Shared photo and video albums, milestones, and timeline moments stored on MEGA.</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={!configured}
          onClick={() => setUploadOpen(true)}
        >
          <Plus size={16} />
          Add Memory
        </button>
      </header>

      {error && (
        <div role="alert" className="memories-alert">
          {error}
        </div>
      )}

      {!configured && !loading && (
        <div className="glass-card memories-empty">
          <Images size={28} color="var(--accent-lavender)" />
          <strong>Backend / Supabase Configuration Pending</strong>
          <span>
            Configure <code>SUPABASE_SERVICE_ROLE_KEY</code>, Firebase Admin credentials, and MEGA
            credentials in <code>backend/.env</code> to store and browse live Memories.
          </span>
        </div>
      )}

      {albums.length > 0 && (
        <div className="memories-albums-strip" aria-label="Memory Categories">
          <button
            type="button"
            className={`memories-chip ${selectedAlbum === '' ? 'is-active' : ''}`}
            onClick={() => setSelectedAlbum('')}
          >
            All Categories
          </button>
          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              className={`memories-chip ${selectedAlbum === album.id ? 'is-active' : ''}`}
              onClick={() => setSelectedAlbum(album.id)}
            >
              {album.name}
            </button>
          ))}
        </div>
      )}

      <div className="glass-card memories-filters">
        <div className="memories-filters__group">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search captions, places, titles..."
            className="memories-input"
            style={{ flex: '1 1 180px' }}
          />
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="memories-input"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="memories-input"
          />
          <select
            aria-label="Media type filter"
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value)}
            className="memories-input"
          >
            <option value="all">Photos & Videos</option>
            <option value="image">Photos Only</option>
            <option value="video">Videos Only</option>
          </select>
          <button
            type="button"
            className={`memories-chip ${favoritesOnly ? 'is-active' : ''}`}
            onClick={() => setFavoritesOnly((prev) => !prev)}
          >
            <Heart size={13} style={{ marginRight: '0.3rem', verticalAlign: 'middle' }} />
            Favourites
          </button>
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

      {configured && (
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
        <div className="glass-card memories-empty">Loading memories...</div>
      ) : memories.length === 0 ? (
        <div className="glass-card memories-empty">
          <Images size={28} color="var(--accent-pink)" />
          <strong>No memories recorded yet</strong>
          <span>Capture your first photo or video memory to begin your shared timeline.</span>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="memories-timeline">
          {memories.map((memory) => {
            const lead = memory.memory_files?.[0];
            const path = lead ? streamTokens[lead.mega_node_id] : '';
            const thumb =
              lead?.media_type === 'image' && path ? buildMediaStreamUrl(path, { preview: true }) : '';
            return (
              <button
                key={memory.id}
                type="button"
                className="glass-card glass-card--interactive timeline-entry"
                onClick={() => setActiveMemory(memory)}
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
                <div>
                  <div className="memory-card__meta">
                    <span>{memory.memory_date}</span>
                    <span>{memory.memory_albums?.name || 'Shared'}</span>
                  </div>
                  <h3 className="memory-card__title">{memory.title}</h3>
                  {memory.caption && <p className="memory-card__caption">{memory.caption}</p>}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="memories-grid">
          {memories.map((memory) => {
            const lead = memory.memory_files?.[0];
            const path = lead ? streamTokens[lead.mega_node_id] : '';
            const thumb =
              lead?.media_type === 'image' && path ? buildMediaStreamUrl(path, { preview: true }) : '';
            return (
              <button
                key={memory.id}
                type="button"
                className="glass-card glass-card--interactive memory-card"
                onClick={() => setActiveMemory(memory)}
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
                <div className="memory-card__body">
                  <div className="memory-card__meta">
                    <span>{memory.memory_date}</span>
                    <span>{memory.memory_albums?.name || 'Memory'}</span>
                  </div>
                  <h3 className="memory-card__title">{memory.title}</h3>
                  {memory.caption && <p className="memory-card__caption">{memory.caption}</p>}
                </div>
              </button>
            );
          })}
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
        streamUrl={
          activeMemory?.memory_files?.[0]
            ? buildMediaStreamUrl(streamTokens[activeMemory.memory_files[0].mega_node_id])
            : ''
        }
        downloadUrl={
          activeMemory?.memory_files?.[0]
            ? buildMediaStreamUrl(streamTokens[activeMemory.memory_files[0].mega_node_id], {
                download: true,
              })
            : ''
        }
        onClose={() => setActiveMemory(null)}
        onToggleFavorite={handleToggleFavorite}
        onDelete={handleDeleteMemory}
      />
    </div>
  );
}
