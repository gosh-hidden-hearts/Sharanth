import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { recordAuthAudit } from '../auth/authService.js';

const VAULT_COLUMNS =
  'id, owner_id, category, encrypted_payload, iv, kdf_salt, kdf_params, encryption_version, is_locked_sensitive, updated_at, created_at';

export const vaultService = {
  async listOwnerRecords(ownerUserId, client = getSupabaseAdmin()) {
    if (!client) return { configured: false, items: [] };
    const { data, error } = await client
      .from('safety_vault_records')
      .select(VAULT_COLUMNS)
      .eq('owner_id', ownerUserId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return { configured: true, items: data || [] };
  },

  async createOwnerRecord(ownerUserId, record, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { data, error } = await client
      .from('safety_vault_records')
      .insert({
        owner_id: ownerUserId,
        category: record.category,
        encrypted_payload: record.encrypted_payload,
        iv: record.iv,
        kdf_salt: record.kdf_salt,
        kdf_params: record.kdf_params,
        encryption_version: record.encryption_version,
        is_locked_sensitive: record.is_locked_sensitive,
      })
      .select(VAULT_COLUMNS)
      .single();
    if (error) throw error;

    await recordAuthAudit({
      userId: ownerUserId,
      action: 'vault.record_created',
      metadata: { recordId: data.id, category: data.category },
    });

    return { configured: true, record: data };
  },

  async updateOwnerRecord(ownerUserId, recordId, updates, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { data, error } = await client
      .from('safety_vault_records')
      .update(updates)
      .eq('id', recordId)
      .eq('owner_id', ownerUserId)
      .select(VAULT_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const err = new Error('Safety Locker record not found for owner.');
      err.statusCode = 404;
      throw err;
    }
    return { configured: true, record: data };
  },

  async deleteOwnerRecord(ownerUserId, recordId, client = getSupabaseAdmin()) {
    if (!client) {
      const err = new Error('Database storage is awaiting configuration.');
      err.statusCode = 503;
      throw err;
    }

    const { data, error } = await client
      .from('safety_vault_records')
      .delete()
      .eq('id', recordId)
      .eq('owner_id', ownerUserId)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const err = new Error('Safety Locker record not found for owner.');
      err.statusCode = 404;
      throw err;
    }

    await recordAuthAudit({
      userId: ownerUserId,
      action: 'vault.record_deleted',
      metadata: { recordId },
    });

    return { deleted: true, id: recordId };
  },
};
