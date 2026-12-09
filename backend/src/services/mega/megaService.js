import { Storage } from 'megajs';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { getMegaFolderPaths, isMegaConfigured } from '../../config/megaConfig.js';
import { logger } from '../../utils/logger.js';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'avif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi']);
const MAX_THUMBNAIL_CACHE_ITEMS = 120;
const MAX_THUMBNAIL_SOURCE_BYTES = 18 * 1024 * 1024;
const MAX_CONCURRENT_PREVIEWS = 5;

function maskEmail(email = '') {
  const [local = '', domain = ''] = email.split('@');
  if (!local || !domain) return '';
  return `${local[0]}***@${domain}`;
}

export function classifyMediaType(name = '') {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (VIDEO_EXTENSIONS.has(ext)) return 'video';
  return 'other';
}

function buildNodePath(node) {
  const parts = [];
  let cursor = node;
  while (cursor && cursor.name && cursor.parent) {
    parts.unshift(cursor.name);
    cursor = cursor.parent;
  }
  return `/${parts.join('/')}`;
}

function serializeNode(node) {
  const fullPath = buildNodePath(node);
  const lastSlash = fullPath.lastIndexOf('/');
  const folderPath = lastSlash > 0 ? fullPath.slice(1, lastSlash) : '';
  return {
    nodeId: node.nodeId,
    name: node.name || 'Unnamed',
    size: node.size || 0,
    directory: Boolean(node.directory),
    timestamp: node.timestamp ? new Date(node.timestamp * 1000).toISOString() : null,
    mediaType: node.directory ? 'folder' : classifyMediaType(node.name),
    path: fullPath,
    folderPath,
  };
}

export function sortMegaNodes(items, sort = 'date_desc') {
  const sorted = [...items];
  sorted.sort((a, b) => {
    if (a.directory !== b.directory) return a.directory ? -1 : 1;
    switch (sort) {
      case 'date_asc':
        return (a.timestamp || '').localeCompare(b.timestamp || '');
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'name_desc':
        return b.name.localeCompare(a.name);
      case 'size_desc':
        return (b.size || 0) - (a.size || 0);
      case 'size_asc':
        return (a.size || 0) - (b.size || 0);
      case 'date_desc':
      default:
        return (b.timestamp || '').localeCompare(a.timestamp || '');
    }
  });
  return sorted;
}

class MegaCloudService {
  constructor() {
    this.storage = null;
    this.connectedAt = null;
    this.accountQuota = null;
    this.connectPromise = null;
    this.thumbnailCache = new Map();
    this.activePreviewJobs = 0;
    this.previewQueue = [];
  }

  getStatus() {
    return {
      sdk: 'megajs',
      configured: isMegaConfigured(),
      connected: Boolean(this.storage),
      connectedAt: this.connectedAt,
      accountMask: isMegaConfigured() ? maskEmail(env.mega.email) : null,
      quota: this.accountQuota,
      folderMap: getMegaFolderPaths(),
    };
  }

  async connect(secondFactorCode = '') {
    if (!isMegaConfigured()) {
      const err = new Error('Cloud storage credentials are awaiting server configuration.');
      err.statusCode = 503;
      throw err;
    }

    if (this.storage) {
      return this.getStatus();
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = (async () => {
      try {
        const otp = secondFactorCode || env.mega.secondFactorCode || undefined;
        const storage = await new Storage({
          email: env.mega.email,
          password: env.mega.password,
          ...(otp ? { secondFactorCode: otp } : {}),
        }).ready;

        this.storage = storage;
        this.connectedAt = new Date().toISOString();

        if (typeof storage.getAccountInfo === 'function') {
          try {
            const info = await storage.getAccountInfo();
            if (info && typeof info === 'object') {
              this.accountQuota = {
                spaceUsed: info.spaceUsed ?? null,
                spaceTotal: info.spaceTotal ?? null,
              };
            }
          } catch {
            this.accountQuota = null;
          }
        }

        logger.info('MEGA Cloud session established', { accountMask: maskEmail(env.mega.email) });
        return this.getStatus();
      } catch (error) {
        this.storage = null;
        this.connectedAt = null;
        this.accountQuota = null;
        logger.warn('MEGA Cloud authentication failed', { message: error.message });
        const err = new Error(`Cloud storage connection failed: ${error.message}`);
        err.statusCode = 502;
        throw err;
      } finally {
        this.connectPromise = null;
      }
    })();

    return this.connectPromise;
  }

  disconnect() {
    if (this.storage && typeof this.storage.close === 'function') {
      this.storage.close();
    }
    this.storage = null;
    this.connectedAt = null;
    this.accountQuota = null;
    this.thumbnailCache.clear();
    return this.getStatus();
  }

  async ensureConnected() {
    if (!this.storage) {
      await this.connect();
    }
    return this.storage;
  }

  async resolveOrCreateFolder(folderPath) {
    const storage = await this.ensureConnected();
    const segments = String(folderPath || '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    let current = storage.root;
    for (const segment of segments) {
      const existing = (current.children || []).find(
        (child) => child.directory && child.name === segment
      );
      current = existing || (await current.mkdir(segment));
    }
    return current;
  }

  async findFolder(folderPath) {
    const storage = await this.ensureConnected();
    const segments = String(folderPath || '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    let current = storage.root;
    for (const segment of segments) {
      const next = (current.children || []).find(
        (child) => child.directory && child.name === segment
      );
      if (!next) return null;
      current = next;
    }
    return current;
  }

  async bootstrapFolders() {
    const folderPaths = Object.values(getMegaFolderPaths());
    const ensured = [];
    for (const folderPath of folderPaths) {
      const node = await this.resolveOrCreateFolder(folderPath);
      ensured.push({ path: folderPath, nodeId: node.nodeId });
    }
    return ensured;
  }

  async createFolder(folderPath) {
    const node = await this.resolveOrCreateFolder(folderPath);
    return serializeNode(node);
  }

  async listFiles({ folderPath = '', search = '', type = 'all', sort = 'date_desc', page = 1, limit = 30 } = {}) {
    const storage = await this.ensureConnected();
    let baseNode = storage.root;

    if (folderPath && folderPath !== '/') {
      const found = await this.findFolder(folderPath);
      if (!found) {
        return { items: [], total: 0, page, limit, folderPath, exists: false };
      }
      baseNode = found;
    }

    const searchLower = search.trim().toLowerCase();
    const filtered = (baseNode.children || []).map(serializeNode).filter((item) => {
      if (searchLower && !item.name.toLowerCase().includes(searchLower)) return false;
      if (type !== 'all' && item.mediaType !== type) return false;
      return true;
    });

    const sorted = sortMegaNodes(filtered, sort);
    const offset = Math.max(0, (page - 1) * limit);
    return {
      folderPath: folderPath || '/',
      exists: true,
      total: sorted.length,
      page,
      limit,
      items: sorted.slice(offset, offset + limit),
    };
  }

  /**
   * Walks storage.root recursively (explicitly excluding Rubbish Bin / storage.trash)
   * and returns all matching active media items (photos/videos).
   */
  async listAllMediaRecursive({ type = 'media', search = '', sort = 'date_desc', folderPath = '' } = {}) {
    const storage = await this.ensureConnected();
    let startNode = storage.root;

    if (folderPath && folderPath !== '/') {
      const found = await this.findFolder(folderPath);
      if (!found) return [];
      startNode = found;
    }

    const results = [];
    const stack = [...(startNode.children || [])];
    const searchLower = search.trim().toLowerCase();

    while (stack.length > 0) {
      const node = stack.pop();
      if (!node) continue;
      if (node.directory) {
        if (Array.isArray(node.children) && node.children.length > 0) {
          stack.push(...node.children);
        }
        continue;
      }

      const serialized = serializeNode(node);
      const isMedia = serialized.mediaType === 'image' || serialized.mediaType === 'video';
      if (type === 'media' && !isMedia) continue;
      if (type === 'image' && serialized.mediaType !== 'image') continue;
      if (type === 'video' && serialized.mediaType !== 'video') continue;
      if (searchLower && !serialized.name.toLowerCase().includes(searchLower)) continue;

      results.push(serialized);
    }

    return sortMegaNodes(results, sort);
  }

  async generateImageAttributes(buffer, mimeType) {
    if (!mimeType?.startsWith('image/')) return {};
    try {
      const [thumbnailImage, previewImage] = await Promise.all([
        sharp(buffer).resize(120, 120, { fit: 'cover' }).jpeg({ quality: 70 }).toBuffer(),
        sharp(buffer).resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer(),
      ]);
      return { thumbnailImage, previewImage };
    } catch {
      return {};
    }
  }

  async uploadBuffer({ buffer, originalName, mimeType, folderPath }) {
    const targetFolder = await this.resolveOrCreateFolder(folderPath);
    const attrs = await this.generateImageAttributes(buffer, mimeType);
    const uploadedNode = await targetFolder.upload(
      {
        name: originalName,
        size: buffer.length,
        ...attrs,
      },
      buffer
    ).complete;

    return serializeNode(uploadedNode);
  }

  async getNodeById(nodeId) {
    const storage = await this.ensureConnected();
    return storage.files?.[nodeId] || null;
  }

  runWithPreviewLimit(fn) {
    return new Promise((resolve, reject) => {
      const execute = async () => {
        this.activePreviewJobs += 1;
        try {
          resolve(await fn());
        } catch (err) {
          reject(err);
        } finally {
          this.activePreviewJobs -= 1;
          const next = this.previewQueue.shift();
          if (next) next();
        }
      };

      if (this.activePreviewJobs < MAX_CONCURRENT_PREVIEWS) {
        execute();
      } else {
        this.previewQueue.push(execute);
      }
    });
  }

  async getPreviewBuffer(nodeId) {
    if (this.thumbnailCache.has(nodeId)) {
      const cached = this.thumbnailCache.get(nodeId);
      this.thumbnailCache.delete(nodeId);
      this.thumbnailCache.set(nodeId, cached);
      return cached;
    }

    return this.runWithPreviewLimit(async () => {
      if (this.thumbnailCache.has(nodeId)) {
        return this.thumbnailCache.get(nodeId);
      }

      const node = await this.getNodeById(nodeId);
      if (!node || node.directory || classifyMediaType(node.name) !== 'image') {
        return null;
      }
      if ((node.size || 0) > MAX_THUMBNAIL_SOURCE_BYTES) {
        return null;
      }

      const rawBuffer = await node.downloadBuffer();
      const previewBuffer = await sharp(rawBuffer)
        .rotate()
        .resize(420, 420, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 78 })
        .toBuffer();

      if (this.thumbnailCache.size >= MAX_THUMBNAIL_CACHE_ITEMS) {
        const oldestKey = this.thumbnailCache.keys().next().value;
        if (oldestKey) this.thumbnailCache.delete(oldestKey);
      }
      this.thumbnailCache.set(nodeId, previewBuffer);
      return previewBuffer;
    });
  }

  async renameNode(nodeId, newName) {
    const node = await this.getNodeById(nodeId);
    if (!node) {
      const err = new Error('Cloud item not found.');
      err.statusCode = 404;
      throw err;
    }
    await node.rename(newName);
    this.thumbnailCache.delete(nodeId);
    return serializeNode(node);
  }

  async deleteNode(nodeId, permanent = false) {
    const node = await this.getNodeById(nodeId);
    if (!node) {
      const err = new Error('Cloud file not found.');
      err.statusCode = 404;
      throw err;
    }
    await node.delete(Boolean(permanent));
    this.thumbnailCache.delete(nodeId);
    return { deleted: true, nodeId, permanent: Boolean(permanent) };
  }
}

export const megaService = new MegaCloudService();
