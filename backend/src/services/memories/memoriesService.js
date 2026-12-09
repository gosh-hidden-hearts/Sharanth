import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';

export const memoriesService = {
  async listAlbums() {
    const supabase = getSupabaseAdmin();
    if (!supabase) return { configured: false, items: [] };
    const { data, error } = await supabase.from('memory_albums').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return { configured: true, items: data || [] };
  },
  async listMemories() {
    const supabase = getSupabaseAdmin();
    if (!supabase) return { configured: false, items: [] };
    const { data, error } = await supabase
      .from('memories')
      .select('*, memory_files(*), memory_albums(*)')
      .order('memory_date', { ascending: false });
    if (error) throw error;
    return { configured: true, items: data || [] };
  },
};
