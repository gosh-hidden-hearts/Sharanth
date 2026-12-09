import { Router } from 'express';
import { z } from 'zod';
import { listAppModules, setModuleEnabled } from '../services/database/supabaseService.js';

const router = Router();

const toggleSchema = z.object({
  is_enabled: z.boolean(),
});

router.get('/', async (_req, res, next) => {
  try {
    res.json(await listAppModules());
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { is_enabled } = toggleSchema.parse(req.body || {});
    res.json(await setModuleEnabled(req.params.id, is_enabled));
  } catch (error) {
    next(error);
  }
});

export default router;
