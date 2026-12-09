import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';

export const vaultService = {
  async listOwnerRecords(ownerUserId) {
    const supabase = getSupabaseAdmin();
    if (!supabase) return { configured: false, items: [] };
    const { data, error } = await supabase
      .from('safety_vault_records')
      .select('id, owner_id, category, encrypted_payload, iv, kdf_salt, kdf_params, encryption_version, updated_at, created_at')
      .eq('owner_id', ownerUserId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return { configured: true, items: data || [] };
  },
};
