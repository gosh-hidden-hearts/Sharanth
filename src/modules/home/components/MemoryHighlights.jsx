import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Cloud, Film, Images, Sparkles } from 'lucide-react';
import { buildMediaStreamUrl, megaApi } from '../../../services/mega/megaApi.js';

export function MemoryHighlights({ highlights = [], megaStatus = null }) {
  const [previewUrls, setPreviewUrls] = useState({});

  useEffect(() => {
    let active = true;
    const filesNeedingTokens = highlights
      .map((item) => item.memory_files?.[0])
      .filter((file) => file?.mega_node_id && file.media_type === 'image' && !file.streamPath);

    if (filesNeedingTokens.length === 0) return () => {};

    Promise.allSettled(
      filesNeedingTokens.map(async (file) => {
        const res = await megaApi.getStreamToken(file.mega_node_id);
        return [file.mega_node_id, buildMediaStreamUrl(res.streamPath, { preview: true })];
      })
    ).then((results) => {
      if (!active) return;
      const map = {};
      for (const r of results) {
        if (r.status === 'fulfilled') {
          map[r.value[0]] = r.value[1];
        }
      }
      setPreviewUrls(map);
    });

    return () => {
      active = false;
    };
  }, [highlights]);

  return (
    <section aria-label="Memory Highlights" className="home-section">
      <div className="section-heading">
        <div>
          <h2>Memory Highlights</h2>
          <p>Recently captured photos, uploaded memories, and shared moments.</p>
        </div>
        <Link to="/memories" className="btn-ghost">
          <Images size={16} />
          Open Memories
        </Link>
      </div>

      {highlights.length === 0 ? (
        <div className="glass-card highlights-empty">
          <div className="highlights-empty__icon">
            <Camera size={24} />
          </div>
          <h3>Your Story Gallery Awaits</h3>
          <p>
            No shared memories or MEGA photos have been indexed yet. Connect your MEGA Cloud drive or
            upload your first photograph to see highlights appear here automatically.
          </p>
          <div className="highlights-empty__actions">
            <Link to="/memories" className="btn-primary">
              <Sparkles size={16} />
              Add First Memory
            </Link>
            <Link to="/mega-cloud" className="btn-ghost">
              <Cloud size={16} />
              {megaStatus?.connected ? 'Browse MEGA Drive' : 'Connect MEGA Cloud'}
            </Link>
          </div>
        </div>
      ) : (
        <div className="highlights-grid">
          {highlights.map((memory) => {
            const leadFile = memory.memory_files?.[0];
            const imageSrc =
              leadFile?.media_type === 'image'
                ? leadFile.streamPath
                  ? buildMediaStreamUrl(leadFile.streamPath, { preview: true })
                  : previewUrls[leadFile.mega_node_id] || ''
                : '';

            return (
              <Link
                key={memory.id}
                to="/memories"
                className="glass-card glass-card--interactive highlight-card"
              >
                <div className="highlight-card__media">
                  {imageSrc ? (
                    <img src={imageSrc} alt={memory.title || 'Shared memory'} loading="lazy" />
                  ) : (
                    <div className="highlight-card__placeholder">
                      {leadFile?.media_type === 'video' ? <Film size={24} /> : <Images size={24} />}
                    </div>
                  )}
                </div>
                <div className="highlight-card__body">
                  <span className="highlight-card__date">{memory.memory_date}</span>
                  <h3>{memory.title}</h3>
                  {memory.caption && <p>{memory.caption}</p>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
