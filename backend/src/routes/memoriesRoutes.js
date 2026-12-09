import { Router } from 'express';
import { z } from 'zod';
import { memoriesService } from '../services/memories/memoriesService.js';
import { uploadMiddleware } from '../middleware/uploadValidator.js';
import { resolveCoupleUser } from '../utils/resolvePartnerUser.js';

const router = Router();

const createAlbumSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).optional().default(''),
  mega_folder_path: z.string().trim().max(240).optional(),
});

const createMemorySchema = z.object({
  title: z.string().trim().min(1).max(120),
  caption: z.string().trim().max(240).optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  memory_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  album_id: z.string().uuid().optional().nullable(),
  location: z.string().trim().max(120).optional().default(''),
});

const updateMemorySchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  caption: z.string().trim().max(240).optional(),
  description: z.string().trim().max(2000).optional(),
  memory_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  album_id: z.string().uuid().nullable().optional(),
  is_favorite: z.boolean().optional(),
});

router.get('/albums', async (_req, res, next) => {
  try {
    res.json(await memoriesService.listAlbums());
  } catch (error) {
    next(error);
  }
});

router.post('/albums', async (req, res, next) => {
  try {
    const payload = createAlbumSchema.parse(req.body || {});
    const profile = await resolveCoupleUser(req.authUser);
    const result = await memoriesService.createAlbum({
      name: payload.name,
      description: payload.description,
      megaFolderPath: payload.mega_folder_path,
      userId: profile?.id || null,
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/highlights', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 6), 1), 12);
    const result = await memoriesService.listMemories();
    res.json({
      configured: result.configured,
      items: (result.items || []).slice(0, limit),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await memoriesService.listMemories({
      albumId: req.query.albumId ? String(req.query.albumId) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      from: req.query.from ? String(req.query.from) : undefined,
      to: req.query.to ? String(req.query.to) : undefined,
      mediaType: req.query.mediaType ? String(req.query.mediaType) : undefined,
      favoritesOnly: String(req.query.favoritesOnly || '') === 'true',
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.post('/', uploadMiddleware.single('file'), async (req, res, next) => {
  try {
    const rawBody = {
      ...req.body,
      album_id: req.body?.album_id || null,
    };
    const payload = createMemorySchema.parse(rawBody);
    const profile = await resolveCoupleUser(req.authUser);

    const result = await memoriesService.createMemoryWithUpload({
      file: req.file,
      title: payload.title,
      caption: payload.caption,
      description: payload.description,
      memoryDate: payload.memory_date,
      albumId: payload.album_id,
      location: payload.location,
      userId: profile?.id || null,
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const payload = updateMemorySchema.parse(req.body || {});
    res.json(await memoriesService.updateMemory(req.params.id, payload));
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleteMega = String(req.query.deleteMega || 'false') === 'true';
    res.json(await memoriesService.deleteMemory(req.params.id, { deleteMega }));
  } catch (error) {
    next(error);
  }
});

export default router;
