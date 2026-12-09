import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../config/supabaseAdmin.js';
import { resolveCoupleUser } from '../utils/resolvePartnerUser.js';

const router = Router();

const createQuoteSchema = z.object({
  quote_text: z.string().trim().min(2).max(1000),
  author: z.string().trim().max(120).optional().default(''),
  category: z
    .enum(['daily_love', 'relationship', 'cute_message', 'romantic_thought', 'personalized'])
    .default('daily_love'),
  is_favorite: z.boolean().optional().default(false),
  is_daily_featured: z.boolean().optional().default(false),
});

function getDayOfYear(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  return Math.floor((date - start) / 86400000);
}

router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return res.json({ configured: false, items: [] });

    let query = supabase
      .from('favourite_quotes')
      .select('*')
      .order('is_daily_featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (req.query.category && req.query.category !== 'all') {
      query = query.eq('category', String(req.query.category));
    }
    if (String(req.query.favoritesOnly || '') === 'true') {
      query = query.eq('is_favorite', true);
    }

    const { data, error } = await query;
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

router.post('/', async (req, res, next) => {
  try {
    const payload = createQuoteSchema.parse(req.body || {});
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Database storage is awaiting configuration.' });
    }

    const profile = await resolveCoupleUser(req.authUser);
    if (payload.is_daily_featured) {
      await supabase.from('favourite_quotes').update({ is_daily_featured: false }).eq('is_daily_featured', true);
    }

    const { data, error } = await supabase
      .from('favourite_quotes')
      .insert({
        ...payload,
        added_by: profile?.id || null,
      })
      .select('*')
      .single();
    if (error) throw error;

    return res.status(201).json({ configured: true, quote: data });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/favorite', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Database storage is awaiting configuration.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('favourite_quotes')
      .select('id, is_favorite')
      .eq('id', req.params.id)
      .maybeSingle();
    if (findErr) throw findErr;
    if (!existing) {
      return res.status(404).json({ error: 'Quote not found.' });
    }

    const { data, error } = await supabase
      .from('favourite_quotes')
      .update({ is_favorite: !existing.is_favorite })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;

    return res.json({ configured: true, quote: data });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/daily', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Database storage is awaiting configuration.' });
    }

    await supabase.from('favourite_quotes').update({ is_daily_featured: false }).eq('is_daily_featured', true);

    const { data, error } = await supabase
      .from('favourite_quotes')
      .update({ is_daily_featured: true })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Quote not found.' });

    return res.json({ configured: true, quote: data });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Database storage is awaiting configuration.' });
    }

    const { error } = await supabase.from('favourite_quotes').delete().eq('id', req.params.id);
    if (error) throw error;
    return res.json({ deleted: true, id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

export default router;
