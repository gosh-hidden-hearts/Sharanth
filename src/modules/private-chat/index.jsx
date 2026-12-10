import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, Download, MessageCircleHeart, Paperclip, Send, Trash2, X } from 'lucide-react';
import { getSupabaseClient, subscribeToCoupleTable } from '../../services/supabase/supabaseClient.js';
import { buildMediaStreamUrl, megaApi } from '../../services/mega/megaApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { appConfig } from '../../config/appConfig.js';
import { privateChatService } from './services/privateChatService.js';
import './styles/privateChat.css';

export default function PrivateChatModule() {
  const { user } = useAuth();
  const [configured, setConfigured] = useState(true);
  const [messages, setMessages] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [partners, setPartners] = useState([]);
  const [streamTokens, setStreamTokens] = useState({});
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [sending, setSending] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const threadRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingChannelRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const otherPartner = partners.find((p) => p.id !== currentUserId);

  const resolveAttachmentTokens = useCallback(async (items) => {
    const nodeIds = Array.from(
      new Set(items.flatMap((m) => (m.chat_attachments || []).map((a) => a.mega_node_id)).filter(Boolean))
    );
    if (nodeIds.length === 0) return;

    const results = await Promise.allSettled(
      nodeIds.map(async (nodeId) => {
        const res = await megaApi.getStreamToken(nodeId);
        return [nodeId, res.streamPath];
      })
    );
    const map = {};
    for (const r of results) {
      if (r.status === 'fulfilled') map[r.value[0]] = r.value[1];
    }
    setStreamTokens((prev) => ({ ...prev, ...map }));
  }, []);

  const loadMessages = useCallback(async () => {
    if (!appConfig.isBackendConfigured) {
      setConfigured(false);
      setLoading(false);
      return;
    }

    setError('');
    try {
      const res = await privateChatService.listMessages(80);
      setConfigured(Boolean(res?.configured));
      const items = res?.items || [];
      setMessages(items);
      setPartners(res?.partners || []);
      setCurrentUserId(res?.currentUserId || null);
      await resolveAttachmentTokens(items);

      if (res?.currentUserId) {
        const unread = items.filter((m) => m.sender_id !== res.currentUserId && !m.read_at);
        await Promise.allSettled(unread.map((m) => privateChatService.markRead(m.id)));
      }
    } catch (err) {
      setConfigured(false);
      setError(err.message || 'Unable to load Private Chat.');
    } finally {
      setLoading(false);
    }
  }, [resolveAttachmentTokens]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages.length, partnerTyping]);

  useEffect(() => {
    const unsubDb = subscribeToCoupleTable({
      table: 'chat_messages',
      event: '*',
      onChange: () => {
        loadMessages();
      },
    });

    const supabase = getSupabaseClient();
    let broadcastChannel = null;
    if (supabase && currentUserId) {
      broadcastChannel = supabase.channel('couple-chat-typing');
      broadcastChannel
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.userId && payload.userId !== currentUserId) {
            setPartnerTyping(Boolean(payload.typing));
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            if (payload.typing) {
              typingTimeoutRef.current = setTimeout(() => setPartnerTyping(false), 3200);
            }
          }
        })
        .subscribe();
      typingChannelRef.current = broadcastChannel;
    }

    return () => {
      unsubDb();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (supabase && broadcastChannel) {
        supabase.removeChannel(broadcastChannel).catch(() => {});
      }
    };
  }, [currentUserId, loadMessages]);

  function notifyTyping(isTyping) {
    if (!typingChannelRef.current || !currentUserId) return;
    typingChannelRef.current
      .send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: currentUserId, typing: isTyping },
      })
      .catch(() => {});
  }

  async function handleSend(event) {
    event.preventDefault();
    if (!text.trim() && !attachment) return;
    setSending(true);
    setError('');
    try {
      notifyTyping(false);
      if (attachment) {
        const formData = new FormData();
        formData.append('body', text.trim());
        formData.append('file', attachment);
        await privateChatService.sendAttachment(formData);
      } else {
        await privateChatService.sendText(text.trim());
      }
      setText('');
      setAttachment(null);
      await loadMessages();
    } catch (err) {
      setError(err.message || 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(messageId) {
    setError('');
    try {
      await privateChatService.deleteMessage(messageId);
      await loadMessages();
    } catch (err) {
      setError(err.message || 'Unable to delete message.');
    }
  }

  return (
    <div className="chat-page">
      <header className="glass-card chat-header">
        <div>
          <h1 className="chat-header__title">
            {otherPartner?.display_name ? `Private Chat with ${otherPartner.display_name}` : 'Private Chat'}
          </h1>
          <div className="chat-header__sub">
            {partnerTyping
              ? `${otherPartner?.display_name || 'Partner'} is typing...`
              : `Two-user authorized sanctuary • Signed in as ${user?.email || 'Partner'}`}
          </div>
        </div>
        <button type="button" className="btn-ghost" onClick={loadMessages}>
          Refresh
        </button>
      </header>

      <div ref={threadRef} className="glass-card chat-thread">
        {error && (
          <div role="alert" style={{ color: 'var(--status-danger)', fontSize: '0.86rem' }}>
            {error}
          </div>
        )}

        {!configured && !loading ? (
          <div className="chat-empty">
            <MessageCircleHeart size={28} color="var(--accent-pink)" />
            <p>
              Real-time messaging is ready. Chat storage is currently connecting so your messages
              can sync privately.
            </p>
          </div>
        ) : loading ? (
          <div className="chat-empty">Loading conversation...</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <MessageCircleHeart size={28} color="var(--accent-pink)" />
            <p>No messages yet — send the first sweet note in your private conversation.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_id === currentUserId;
            return (
              <div
                key={msg.id}
                className={`chat-bubble ${isMine ? 'chat-bubble--mine' : 'chat-bubble--theirs'}`}
              >
                {(msg.chat_attachments || []).map((att) => {
                  const path = streamTokens[att.mega_node_id];
                  const isImage = att.mime_type?.startsWith('image/');
                  const previewUrl = path ? buildMediaStreamUrl(path, { preview: isImage }) : '';
                  const downloadUrl = path ? buildMediaStreamUrl(path, { download: true }) : '';
                  return (
                    <div key={att.id} className="chat-bubble__attachment">
                      {isImage && previewUrl ? (
                        <a href={downloadUrl} target="_blank" rel="noreferrer">
                          <img src={previewUrl} alt={att.file_name} loading="lazy" />
                        </a>
                      ) : (
                        <a href={downloadUrl || '#'} download={att.file_name} className="chat-bubble__file">
                          <Download size={14} />
                          <span>{att.file_name}</span>
                        </a>
                      )}
                    </div>
                  );
                })}

                {msg.body && <p className="chat-bubble__text">{msg.body}</p>}

                <div className="chat-bubble__meta">
                  <span>
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {isMine && (
                    <span title={msg.read_at ? 'Read' : 'Sent'}>
                      {msg.read_at ? <CheckCheck size={14} color="var(--accent-pink)" /> : <Check size={14} />}
                    </span>
                  )}
                  {isMine && (
                    <button
                      type="button"
                      className="chat-delete-btn"
                      aria-label="Delete message"
                      onClick={() => handleDelete(msg.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="glass-card chat-composer">
        {attachment && (
          <div className="chat-composer__preview">
            <span>Attached: {attachment.name}</span>
            <button
              type="button"
              className="chat-delete-btn"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
            >
              <X size={16} />
            </button>
          </div>
        )}
        <div className="chat-composer__row">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,application/pdf"
            hidden
            onChange={(e) => setAttachment(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            className="mobile-icon-btn"
            aria-label="Attach photo or file"
            disabled={!configured || sending}
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={18} />
          </button>
          <input
            type="text"
            value={text}
            disabled={!configured || sending}
            onChange={(e) => {
              setText(e.target.value);
              notifyTyping(Boolean(e.target.value.trim()));
            }}
            placeholder={
              configured ? 'Write a private message...' : 'Chat is connecting...'
            }
            className="chat-input"
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={!configured || sending || (!text.trim() && !attachment)}
          >
            <Send size={16} />
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
