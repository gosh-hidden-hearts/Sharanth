import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../config/supabaseAdmin.js';

const router = Router();

const updateCoupleSchema = z.object({
  space_title: z.string().trim().min(1).max(120).optional(),
  relationship_intro: z.string().trim().min(1).max(600).optional(),
  anniversary_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

router.get('/', async (_req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.json({ configured: false, settings: null, partners: [] });
    }

    const [{ data: settings, error: settingsErr }, { data: partners, error: partnersErr }] =
      await Promise.all([
        supabase.from('couple_settings').select('*').limit(1).maybeSingle(),
        supabase
          .from('users')
          .select('id, display_name, avatar_url, role, bio, last_seen_at')
          .eq('is_active', true)
          .order('role', { ascending: true }),
      ]);

    if (settingsErr) throw settingsErr;
    if (partnersErr) throw partnersErr;

    return res.json({
      configured: true,
      settings: settings || null,
      partners: partners || [],
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/', async (req, res, next) => {
  try {
    const payload = updateCoupleSchema.parse(req.body || {});
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Database storage is awaiting configuration.' });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('couple_settings')
      .select('id')
      .limit(1)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing) {
      return res.status(404).json({ error: 'Couple settings record not initialized.' });
    }

    const { data, error } = await supabase
      .from('couple_settings')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw error;

    return res.json({ configured: true, settings: data });
  } catch (error) {
    return next(error);
  }
});

export default router;
