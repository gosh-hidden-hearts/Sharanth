import { Storage } from 'megajs';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { getMegaFolderPaths, isMegaConfigured } from '../../config/megaConfig.js';
import { logger } from '../../utils/logger.js';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'avif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi']);

function maskEmail(email = '') {
  const [local = '', domain = ''] = email.split('@');
  if (!local || !domain) return '';
  return `${local[0]}***@${domain}`;
}

function classifyMediaType(name = '') {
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
  return {
    nodeId: node.nodeId,
    name: node.name || 'Unnamed',
    size: node.size || 0,
    directory: Boolean(node.directory),
    timestamp: node.timestamp ? new Date(node.timestamp * 1000).toISOString() : null,
    mediaType: node.directory ? 'folder' : classifyMediaType(node.name),
    path: buildNodePath(node),
  };
}

class MegaCloudService {
  constructor() {
    this.storage = null;
    this.connectedAt = null;
    this.connectPromise = null;
  }

  getStatus() {
    return {
      sdk: 'megajs',
      configured: isMegaConfigured(),
      connected: Boolean(this.storage),
      connectedAt: this.connectedAt,
      accountMask: isMegaConfigured() ? maskEmail(env.mega.email) : null,
      folderMap: getMegaFolderPaths(),
    };
  }

  async connect(secondFactorCode = '') {
    if (!isMegaConfigured()) {
      const err = new Error('MEGA Cloud credentials are awaiting backend environment configuration.');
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
        logger.info('MEGA Cloud session established', { accountMask: maskEmail(env.mega.email) });
        return this.getStatus();
      } catch (error) {
        this.storage = null;
        this.connectedAt = null;
        logger.warn('MEGA Cloud authentication failed', { message: error.message });
        const err = new Error(`MEGA connection failed: ${error.message}`);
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

  async listFiles({ folderPath = '', search = '', type = 'all', page = 1, limit = 30 } = {}) {
    const storage = await this.ensureConnected();
    let baseNode = storage.root;

    if (folderPath) {
      const found = await this.findFolder(folderPath);
      if (!found) {
        return { items: [], total: 0, page, limit, folderPath };
      }
      baseNode = found;
    }

    const searchLower = search.trim().toLowerCase();
    const children = (baseNode.children || []).map(serializeNode).filter((item) => {
      if (searchLower && !item.name.toLowerCase().includes(searchLower)) return false;
      if (type !== 'all' && item.mediaType !== type) return false;
      return true;
    });

    children.sort((a, b) => {
      if (a.directory !== b.directory) return a.directory ? -1 : 1;
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });

    const offset = Math.max(0, (page - 1) * limit);
    return {
      folderPath: folderPath || '/',
      total: children.length,
      page,
      limit,
      items: children.slice(offset, offset + limit),
    };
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

  async deleteNode(nodeId, permanent = false) {
    const node = await this.getNodeById(nodeId);
    if (!node) {
      const err = new Error('MEGA file not found.');
      err.statusCode = 404;
      throw err;
    }
    await node.delete(Boolean(permanent));
    return { deleted: true, nodeId, permanent: Boolean(permanent) };
  }
}

export const megaService = new MegaCloudService();
