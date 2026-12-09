import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabaseAdmin.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return res.json({ configured: false, items: [] });
    const { data, error } = await supabase
      .from('favourite_quotes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.json({ configured: true, items: data || [] });
  } catch (error) {
    return next(error);
  }
});

export default router;
