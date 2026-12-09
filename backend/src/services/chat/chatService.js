import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';

export const chatService = {
  async listRecentMessages(limit = 50) {
    const supabase = getSupabaseAdmin();
    if (!supabase) return { configured: false, items: [] };
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*, chat_attachments(*)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return { configured: true, items: (data || []).reverse() };
  },
};
