import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { getMegaFolderPaths } from '../../config/megaConfig.js';
import { megaService, classifyMediaType } from '../mega/megaService.js';
import { recordAuthAudit } from '../auth/authService.js';

function toSlug(name = '') {
  const base = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'album'}-${Date.now().toString(36)}`;
}

export const memoriesService = {
  async listAlbums(client = getSupabaseAdmin()) {
    if (!client) return { configured: false, items: [] };
    const { data, error } = await client
      .from('memory_albums')
      .select('*')
      .order('is_system', { ascending: false })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return { configured: true, items: data || [] };
  },

  async createAlbum({ name, description = '', megaFolderPath, userId }, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Supabase is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const defaultFolder = getMegaFolderPaths().sharedMemories;
    const { data, error } = await client
      .from('memory_albums')
      .insert({
        slug: toSlug(name),
        name,
        description,
        is_system: false,
        mega_folder_path: megaFolderPath || defaultFolder,
        created_by: userId || null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return { configured: true, album: data };
  },

  async listMemories(filters = {}, client = getSupabaseAdmin()) {
    if (!client) return { configured: false, items: [] };
    let query = client
      .from('memories')
      .select('*, memory_files(*), memory_albums(*)')
      .order('memory_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (filters.albumId) {
      query = query.eq('album_id', filters.albumId);
    }
    if (filters.from) {
      query = query.gte('memory_date', filters.from);
    }
    if (filters.to) {
      query = query.lte('memory_date', filters.to);
    }
    if (filters.favoritesOnly) {
      query = query.eq('is_favorite', true);
    }

    const { data, error } = await query;
    if (error) throw error;

    let items = data || [];
    if (filters.search) {
      const term = filters.search.trim().toLowerCase();
      items = items.filter(
        (m) =>
          m.title?.toLowerCase().includes(term) ||
          m.caption?.toLowerCase().includes(term) ||
          m.description?.toLowerCase().includes(term) ||
          m.location?.toLowerCase().includes(term)
      );
    }

    if (filters.mediaType && filters.mediaType !== 'all') {
      items = items.filter((m) =>
        (m.memory_files || []).some((f) => f.media_type === filters.mediaType)
      );
    }

    return { configured: true, items };
  },

  async createMemoryWithUpload({
    file,
    title,
    caption = '',
    description = '',
    memoryDate,
    albumId = null,
    location = '',
    userId = null,
  }, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Supabase is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }
    if (!file) {
      const err = new Error('A photo or video file is required.');
      err.statusCode = 400;
      throw err;
    }

    let targetFolder = getMegaFolderPaths().sharedMemories;
    if (albumId) {
      const { data: album } = await client
        .from('memory_albums')
        .select('mega_folder_path')
        .eq('id', albumId)
        .maybeSingle();
      if (album?.mega_folder_path) {
        targetFolder = album.mega_folder_path;
      }
    } else if (file.mimetype?.startsWith('video/')) {
      targetFolder = getMegaFolderPaths().sharedVideos;
    }

    const megaNode = await megaService.uploadBuffer({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      folderPath: targetFolder,
    });

    const { data: memory, error: memError } = await client
      .from('memories')
      .insert({
        album_id: albumId || null,
        title,
        caption,
        description,
        memory_date: memoryDate || new Date().toISOString().slice(0, 10),
        location,
        created_by: userId,
      })
      .select('*')
      .single();
    if (memError) throw memError;

    const { data: memoryFile, error: fileError } = await client
      .from('memory_files')
      .insert({
        memory_id: memory.id,
        mega_node_id: megaNode.nodeId,
        mega_path: megaNode.path,
        file_name: megaNode.name,
        mime_type: file.mimetype || 'application/octet-stream',
        media_type: classifyMediaType(megaNode.name),
        file_size: megaNode.size,
        mega_created_at: megaNode.timestamp,
        uploaded_by: userId,
      })
      .select('*')
      .single();
    if (fileError) throw fileError;

    await recordAuthAudit({
      userId,
      action: 'memories.created',
      metadata: { memoryId: memory.id, megaNodeId: megaNode.nodeId },
    });

    return {
      configured: true,
      memory: {
        ...memory,
        memory_files: [memoryFile],
      },
    };
  },

  async updateMemory(id, updates, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Supabase is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }
    const { data, error } = await client
      .from('memories')
      .update(updates)
      .eq('id', id)
      .select('*, memory_files(*), memory_albums(*)')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const err = new Error('Memory not found.');
      err.statusCode = 404;
      throw err;
    }
    return { configured: true, memory: data };
  },

  async deleteMemory(id, { deleteMega = false } = {}, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Supabase is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { data: files } = await client
      .from('memory_files')
      .select('mega_node_id')
      .eq('memory_id', id);

    const { error } = await client.from('memories').delete().eq('id', id);
    if (error) throw error;

    if (deleteMega && Array.isArray(files)) {
      for (const file of files) {
        if (file.mega_node_id) {
          await megaService.deleteNode(file.mega_node_id, false).catch(() => {});
        }
      }
    }

    return { deleted: true, id };
  },
};
