import { z } from 'zod';
import { megaService } from '../services/mega/megaService.js';
import { getMegaFolderPaths } from '../config/megaConfig.js';
import { signMediaToken, verifyMediaToken } from '../utils/mediaToken.js';
import { requireAuthorizedCouple } from '../middleware/authMiddleware.js';

const connectSchema = z.object({
  secondFactorCode: z.string().trim().max(12).optional(),
});

const folderSchema = z.object({
  folderPath: z.string().trim().min(1).max(300),
});

const renameSchema = z.object({
  name: z.string().trim().min(1).max(180),
});

const listQuerySchema = z.object({
  folderPath: z.string().trim().max(300).optional().default(''),
  search: z.string().trim().max(120).optional().default(''),
  type: z.enum(['all', 'folder', 'image', 'video', 'other']).optional().default('all'),
  sort: z
    .enum(['date_desc', 'date_asc', 'name_asc', 'name_desc', 'size_desc', 'size_asc'])
    .optional()
    .default('date_desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

function inferContentType(fileName = '') {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    pdf: 'application/pdf',
  };
  return map[ext] || 'application/octet-stream';
}

export async function getMegaStatus(_req, res) {
  res.json(megaService.getStatus());
}

export async function connectMega(req, res, next) {
  try {
    const parsed = connectSchema.parse(req.body || {});
    const status = await megaService.connect(parsed.secondFactorCode || '');
    res.json(status);
  } catch (error) {
    next(error);
  }
}

export async function disconnectMega(_req, res) {
  res.json(megaService.disconnect());
}

export async function bootstrapMegaFolders(_req, res, next) {
  try {
    const folders = await megaService.bootstrapFolders();
    res.json({ folders });
  } catch (error) {
    next(error);
  }
}

export async function createMegaFolder(req, res, next) {
  try {
    const { folderPath } = folderSchema.parse(req.body || {});
    const folder = await megaService.createFolder(folderPath);
    res.status(201).json({ folder });
  } catch (error) {
    next(error);
  }
}

export async function listMegaFiles(req, res, next) {
  try {
    const query = listQuerySchema.parse(req.query);
    const result = await megaService.listFiles(query);
    const uid = req.authUser?.uid || 'anon';
    const items = (result.items || []).map((item) => {
      if (item.directory) return item;
      const token = signMediaToken({ uid, nodeId: item.nodeId });
      return {
        ...item,
        streamPath: `/api/mega/stream/${encodeURIComponent(item.nodeId)}?token=${encodeURIComponent(token)}`,
      };
    });
    res.json({ ...result, items });
  } catch (error) {
    next(error);
  }
}

export async function uploadMegaFile(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file attached for upload.' });
    }
    const defaultFolder = getMegaFolderPaths().sharedPhotos;
    const folderPath = String(req.body?.folderPath || defaultFolder).trim();

    const uploaded = await megaService.uploadBuffer({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      folderPath,
    });

    const token = signMediaToken({ uid: req.authUser.uid, nodeId: uploaded.nodeId });
    res.status(201).json({
      file: uploaded,
      streamPath: `/api/mega/stream/${encodeURIComponent(uploaded.nodeId)}?token=${encodeURIComponent(token)}`,
    });
  } catch (error) {
    next(error);
  }
}

export async function renameMegaFile(req, res, next) {
  try {
    const { nodeId } = req.params;
    const { name } = renameSchema.parse(req.body || {});
    const file = await megaService.renameNode(nodeId, name);
    res.json({ file });
  } catch (error) {
    next(error);
  }
}

export async function issueMediaToken(req, res) {
  const { nodeId } = req.params;
  const token = signMediaToken({ uid: req.authUser.uid, nodeId });
  res.json({
    nodeId,
    token,
    streamPath: `/api/mega/stream/${encodeURIComponent(nodeId)}?token=${encodeURIComponent(token)}`,
  });
}

export async function streamMegaMedia(req, res, next) {
  try {
    const { nodeId } = req.params;
    const queryToken = req.query.token ? String(req.query.token) : '';
    const isPreview = String(req.query.preview || '') === '1';
    const isDownload = String(req.query.download || '') === '1';

    if (queryToken) {
      const verified = verifyMediaToken(queryToken, nodeId);
      if (!verified) {
        return res.status(401).json({ error: 'Invalid or expired media stream token.' });
      }
    } else {
      let authorized = false;
      await new Promise((resolve) => {
        requireAuthorizedCouple(req, res, (err) => {
          authorized = !err && Boolean(req.authUser);
          resolve();
        });
      });
      if (!authorized) return;
    }

    const node = await megaService.getNodeById(nodeId);
    if (!node || node.directory) {
      return res.status(404).json({ error: 'Media file not found in Cloud Drive.' });
    }

    if (isPreview) {
      try {
        const previewBuffer = await megaService.getPreviewBuffer(nodeId);
        if (previewBuffer) {
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('Cache-Control', 'private, max-age=300');
          res.setHeader('Content-Length', String(previewBuffer.length));
          return res.send(previewBuffer);
        }
      } catch {
        // Fall back to direct file stream if preview conversion fails
      }
    }

    const totalSize = Number(node.size || 0);
    const contentType = inferContentType(node.name);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('Accept-Ranges', 'bytes');
    if (isDownload && node.name) {
      const safeName = node.name.replace(/["\r\n]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && totalSize > 0) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          return res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
        res.setHeader('Content-Length', String(end - start + 1));
        const rangeStream = node.download({ start, end });
        rangeStream.on('error', next);
        return rangeStream.pipe(res);
      }
    }

    if (totalSize > 0) {
      res.setHeader('Content-Length', String(totalSize));
    }
    const stream = node.download();
    stream.on('error', next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
}

export async function deleteMegaFile(req, res, next) {
  try {
    const { nodeId } = req.params;
    const permanent = String(req.query.permanent || 'false') === 'true';
    const result = await megaService.deleteNode(nodeId, permanent);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
