import path from 'node:path';
import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { getMegaFolderPaths, isMegaConfigured } from '../../config/megaConfig.js';
import { megaService, classifyMediaType } from '../mega/megaService.js';
import { recordAuthAudit } from '../auth/authService.js';
import { signMediaToken } from '../../utils/mediaToken.js';

function toSlug(name = '') {
  const base = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'album'}-${Date.now().toString(36)}`;
}

export function readableTitleFromFilename(filename = '') {
  const stem = path.basename(filename, path.extname(filename));
  return stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || filename || 'Untitled Memory';
}

export function buildRenamedFilename(newTitle, existingFilename) {
  const ext = path.extname(existingFilename || '');
  const safeBase = String(newTitle || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .slice(0, 140);
  if (!safeBase) return existingFilename;
  if (ext && safeBase.toLowerCase().endsWith(ext.toLowerCase())) {
    return safeBase;
  }
  return `${safeBase}${ext}`;
}

function inferMimeFromName(filename = '') {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
  };
  return map[ext] || 'application/octet-stream';
}

function attachStreamPaths(items, uid) {
  return items.map((memory) => ({
    ...memory,
    memory_files: (memory.memory_files || []).map((file) => {
      if (!file?.mega_node_id) return file;
      const token = signMediaToken({ uid: uid || 'couple', nodeId: file.mega_node_id });
      return {
        ...file,
        streamPath: `/api/mega/stream/${encodeURIComponent(file.mega_node_id)}?token=${encodeURIComponent(token)}`,
      };
    }),
  }));
}

function mapMegaNodeToMemory(node) {
  const memoryDate = node.timestamp
    ? new Date(node.timestamp).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return {
    id: `mega:${node.nodeId}`,
    source: 'mega',
    isSaved: false,
    title: readableTitleFromFilename(node.name),
    caption: '',
    description: '',
    memory_date: memoryDate,
    location: node.folderPath ? node.folderPath.replace(/^MEGA\//i, '') : 'Cloud Drive',
    is_favorite: false,
    album_id: null,
    memory_albums: null,
    created_at: node.timestamp || new Date().toISOString(),
    memory_files: [
      {
        id: `mega-file:${node.nodeId}`,
        mega_node_id: node.nodeId,
        mega_path: node.path,
        file_name: node.name,
        mime_type: inferMimeFromName(node.name),
        media_type: node.mediaType,
        file_size: node.size || 0,
        mega_created_at: node.timestamp,
      },
    ],
  };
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
      const err = new Error('Database storage is awaiting configuration.');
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
    const supabaseConfigured = Boolean(client);
    const includeMega = filters.includeMega !== false;
    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(Math.max(1, Number(filters.limit || 24)), 60);

    let savedItems = [];
    if (client) {
      const { data, error } = await client
        .from('memories')
        .select('*, memory_files(*), memory_albums(*)')
        .order('memory_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;

      savedItems = (data || []).map((row) => ({
        ...row,
        source: 'supabase',
        isSaved: true,
      }));
    }

    const indexedNodeIds = new Set(
      savedItems.flatMap((m) => (m.memory_files || []).map((f) => f.mega_node_id)).filter(Boolean)
    );

    let megaItems = [];
    let megaConnected = false;
    let megaError = null;

    if (includeMega && isMegaConfigured()) {
      try {
        const rawMegaMedia = await megaService.listAllMediaRecursive({ type: 'media', sort: 'date_desc' });
        megaConnected = true;
        megaItems = rawMegaMedia
          .filter((node) => !indexedNodeIds.has(node.nodeId))
          .map(mapMegaNodeToMemory);
      } catch (err) {
        megaError = err.message;
      }
    }

    const unsavedMegaCount = megaItems.length;
    let combined = [...savedItems, ...megaItems];

    if (filters.source === 'saved') {
      combined = combined.filter((m) => m.isSaved);
    } else if (filters.source === 'unsaved') {
      combined = combined.filter((m) => !m.isSaved);
    }

    if (filters.albumId) {
      combined = combined.filter((m) => m.album_id === filters.albumId);
    }
    if (filters.from) {
      combined = combined.filter((m) => (m.memory_date || '') >= filters.from);
    }
    if (filters.to) {
      combined = combined.filter((m) => (m.memory_date || '') <= filters.to);
    }
    if (filters.favoritesOnly) {
      combined = combined.filter((m) => Boolean(m.is_favorite));
    }
    if (filters.mediaType && filters.mediaType !== 'all') {
      combined = combined.filter((m) =>
        (m.memory_files || []).some((f) => f.media_type === filters.mediaType)
      );
    }
    if (filters.search) {
      const term = filters.search.trim().toLowerCase();
      combined = combined.filter(
        (m) =>
          m.title?.toLowerCase().includes(term) ||
          m.caption?.toLowerCase().includes(term) ||
          m.description?.toLowerCase().includes(term) ||
          m.location?.toLowerCase().includes(term) ||
          (m.memory_files || []).some((f) => f.file_name?.toLowerCase().includes(term))
      );
    }

    combined.sort((a, b) => (b.memory_date || '').localeCompare(a.memory_date || ''));

    const total = combined.length;
    const offset = (page - 1) * limit;
    const pagedItems = attachStreamPaths(combined.slice(offset, offset + limit), filters.uid);

    return {
      configured: supabaseConfigured || megaConnected,
      supabaseConfigured,
      megaConfigured: isMegaConfigured(),
      megaConnected,
      megaError,
      total,
      page,
      limit,
      unsavedMegaCount,
      items: pagedItems,
    };
  },

  async importMegaMediaToMemory(
    {
      nodeId,
      title,
      caption = '',
      description = '',
      memoryDate,
      albumId = null,
      location = '',
      isFavorite = false,
      renameMegaFile = false,
      userId = null,
      uid = null,
    },
    client = getSupabaseAdmin()
  ) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration to save memory details.');
      err.statusCode = 503;
      throw err;
    }

    let node = await megaService.getNodeById(nodeId);
    if (!node || node.directory) {
      const err = new Error('Photo or video not found in Cloud Drive.');
      err.statusCode = 404;
      throw err;
    }

    const { data: existingFile } = await client
      .from('memory_files')
      .select('memory_id')
      .eq('mega_node_id', nodeId)
      .maybeSingle();

    if (existingFile?.memory_id) {
      return this.updateMemory(
        existingFile.memory_id,
        {
          title: title || undefined,
          caption,
          description,
          memory_date: memoryDate,
          album_id: albumId,
          location,
          is_favorite: isFavorite,
          renameMegaFile,
          uid,
        },
        client
      );
    }

    let serialized;
    if (renameMegaFile && title) {
      const targetName = buildRenamedFilename(title, node.name);
      serialized = await megaService.renameNode(nodeId, targetName);
    } else {
      const parts = [];
      let cursor = node;
      while (cursor && cursor.name && cursor.parent) {
        parts.unshift(cursor.name);
        cursor = cursor.parent;
      }
      const fullPath = `/${parts.join('/')}`;
      serialized = {
        nodeId: node.nodeId,
        name: node.name || 'Unnamed',
        size: node.size || 0,
        timestamp: node.timestamp ? new Date(node.timestamp * 1000).toISOString() : null,
        path: fullPath,
      };
    }

    const resolvedDate =
      memoryDate ||
      (serialized.timestamp ? serialized.timestamp.slice(0, 10) : new Date().toISOString().slice(0, 10));

    const { data: memory, error: memError } = await client
      .from('memories')
      .insert({
        album_id: albumId || null,
        title: title || readableTitleFromFilename(serialized.name),
        caption,
        description,
        memory_date: resolvedDate,
        location,
        is_favorite: Boolean(isFavorite),
        created_by: userId,
      })
      .select('*')
      .single();
    if (memError) throw memError;

    const { data: memoryFile, error: fileError } = await client
      .from('memory_files')
      .insert({
        memory_id: memory.id,
        mega_node_id: serialized.nodeId,
        mega_path: serialized.path,
        file_name: serialized.name,
        mime_type: inferMimeFromName(serialized.name),
        media_type: classifyMediaType(serialized.name),
        file_size: serialized.size || 0,
        mega_created_at: serialized.timestamp,
        uploaded_by: userId,
      })
      .select('*')
      .single();
    if (fileError) throw fileError;

    const [enriched] = attachStreamPaths(
      [{ ...memory, source: 'supabase', isSaved: true, memory_files: [memoryFile] }],
      uid
    );
    return { configured: true, memory: enriched };
  },

  async syncAllMegaToMemories({ userId = null, uid = null } = {}, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const megaMedia = await megaService.listAllMediaRecursive({ type: 'media', sort: 'date_desc' });
    const { data: existingFiles, error } = await client.from('memory_files').select('mega_node_id');
    if (error) throw error;

    const existingIds = new Set((existingFiles || []).map((f) => f.mega_node_id));
    const pending = megaMedia.filter((node) => !existingIds.has(node.nodeId));

    let importedCount = 0;
    for (const node of pending) {
      await this.importMegaMediaToMemory(
        {
          nodeId: node.nodeId,
          title: readableTitleFromFilename(node.name),
          memoryDate: node.timestamp ? node.timestamp.slice(0, 10) : undefined,
          location: node.folderPath ? node.folderPath.replace(/^MEGA\//i, '') : 'Cloud Drive',
          userId,
          uid,
        },
        client
      );
      importedCount += 1;
    }

    return { configured: true, importedCount, totalMegaMedia: megaMedia.length };
  },

  async createMemoryWithUpload(
    {
      file,
      title,
      caption = '',
      description = '',
      memoryDate,
      albumId = null,
      location = '',
      userId = null,
      uid = null,
    },
    client = getSupabaseAdmin()
  ) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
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

    const [enriched] = attachStreamPaths(
      [{ ...memory, source: 'supabase', isSaved: true, memory_files: [memoryFile] }],
      uid
    );
    return { configured: true, memory: enriched };
  },

  async updateMemory(id, updates, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { renameMegaFile, uid, ...dbUpdates } = updates;
    const { data, error } = await client
      .from('memories')
      .update(dbUpdates)
      .eq('id', id)
      .select('*, memory_files(*), memory_albums(*)')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const err = new Error('Memory not found.');
      err.statusCode = 404;
      throw err;
    }

    if (renameMegaFile && dbUpdates.title && data.memory_files?.[0]?.mega_node_id) {
      const leadFile = data.memory_files[0];
      const nextFilename = buildRenamedFilename(dbUpdates.title, leadFile.file_name);
      if (nextFilename !== leadFile.file_name) {
        const renamed = await megaService.renameNode(leadFile.mega_node_id, nextFilename);
        await client
          .from('memory_files')
          .update({ file_name: renamed.name, mega_path: renamed.path })
          .eq('id', leadFile.id);
        leadFile.file_name = renamed.name;
        leadFile.mega_path = renamed.path;
      }
    }

    const [enriched] = attachStreamPaths([{ ...data, source: 'supabase', isSaved: true }], uid);
    return { configured: true, memory: enriched };
  },

  async deleteMemory(id, { deleteMega = false } = {}, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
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
