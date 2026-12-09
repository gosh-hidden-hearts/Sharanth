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

router.get('/', async (_req, res, next) => {
  try {
    res.json(await memoriesService.listMemories());
  } catch (error) {
    next(error);
  }
});

export default router;
