import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabaseAdmin.js';

const router = Router();

function getDayOfYear(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  return Math.floor((date - start) / 86400000);
}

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

router.get('/daily', async (_req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return res.json({ configured: false, quote: null });

    const { data, error } = await supabase
      .from('favourite_quotes')
      .select('*')
      .order('is_daily_featured', { ascending: false })
      .order('created_at', { ascending: true });
    if (error) throw error;

    const quotes = data || [];
    if (quotes.length === 0) {
      return res.json({ configured: true, quote: null });
    }

    const featured = quotes.find((q) => q.is_daily_featured);
    const chosen = featured || quotes[getDayOfYear() % quotes.length];
    return res.json({ configured: true, quote: chosen });
  } catch (error) {
    return next(error);
  }
});

export default router;
