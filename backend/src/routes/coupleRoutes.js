import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabaseAdmin.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return res.json({ configured: false, settings: null });
    const { data, error } = await supabase.from('couple_settings').select('*').limit(1).maybeSingle();
    if (error) throw error;
    return res.json({ configured: true, settings: data });
  } catch (error) {
    return next(error);
  }
});

export default router;
