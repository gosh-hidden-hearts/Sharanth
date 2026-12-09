import { Router } from 'express';
import { memoriesService } from '../services/memories/memoriesService.js';

const router = Router();

router.get('/albums', async (_req, res, next) => {
  try {
    res.json(await memoriesService.listAlbums());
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

router.get('/', async (_req, res, next) => {
  try {
    res.json(await memoriesService.listMemories());
  } catch (error) {
    next(error);
  }
});

export default router;
