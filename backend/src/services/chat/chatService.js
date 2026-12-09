import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { getMegaFolderPaths } from '../../config/megaConfig.js';
import { classifyMediaType, megaService } from '../mega/megaService.js';

export const chatService = {
  async listRecentMessages(limit = 50, client = getSupabaseAdmin()) {
    if (!client) return { configured: false, items: [], partners: [] };

    const [{ data: messages, error }, { data: partners }] = await Promise.all([
      client
        .from('chat_messages')
        .select('*, chat_attachments(*)')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(limit),
      client
        .from('users')
        .select('id, display_name, avatar_url, role, last_seen_at')
        .eq('is_active', true),
    ]);

    if (error) throw error;
    return {
      configured: true,
      items: (messages || []).reverse(),
      partners: partners || [],
    };
  },

  async sendMessage({ senderId, body = '', replyToId = null, file = null }, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { data: partners } = await client
      .from('users')
      .select('id')
      .neq('id', senderId)
      .limit(1);
    const recipientId = partners?.[0]?.id || null;

    let megaNode = null;
    let messageType = 'text';

    if (file) {
      const chatFolder = getMegaFolderPaths().sharedChat;
      megaNode = await megaService.uploadBuffer({
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        folderPath: chatFolder,
      });
      messageType = classifyMediaType(megaNode.name) === 'image' ? 'image' : 'file';
    }

    const { data: msg, error: msgError } = await client
      .from('chat_messages')
      .insert({
        sender_id: senderId,
        recipient_id: recipientId,
        message_type: messageType,
        body: body.trim(),
        reply_to_id: replyToId || null,
      })
      .select('*')
      .single();
    if (msgError) throw msgError;

    let attachments = [];
    if (megaNode) {
      const { data: att, error: attError } = await client
        .from('chat_attachments')
        .insert({
          message_id: msg.id,
          mega_node_id: megaNode.nodeId,
          mega_path: megaNode.path,
          file_name: megaNode.name,
          mime_type: file.mimetype || 'application/octet-stream',
          file_size: megaNode.size,
        })
        .select('*')
        .single();
      if (attError) throw attError;
      attachments = [att];
    }

    return {
      configured: true,
      message: {
        ...msg,
        chat_attachments: attachments,
      },
    };
  },

  async markAsRead(messageId, readerUserId, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }
    const { data, error } = await client
      .from('chat_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('id', messageId)
      .neq('sender_id', readerUserId)
      .is('read_at', null)
      .select('id, read_at')
      .maybeSingle();
    if (error) throw error;
    return { updated: Boolean(data), message: data };
  },

  async deleteMessage(messageId, senderUserId, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }
    const { data, error } = await client
      .from('chat_messages')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', messageId)
      .eq('sender_id', senderUserId)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const err = new Error('Message not found or you can only delete your own messages.');
      err.statusCode = 404;
      throw err;
    }
    return { deleted: true, id: messageId };
  },
};
