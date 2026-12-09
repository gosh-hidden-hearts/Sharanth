import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';

export const EXPECTED_SCHEMA_TABLES = [
  'users',
  'user_permissions',
  'couple_settings',
  'memory_albums',
  'memories',
  'memory_files',
  'chat_messages',
  'chat_attachments',
  'safety_vault_records',
  'favourite_quotes',
  'app_modules',
  'activity_logs',
];

export async function verifyDatabaseSchema(client = getSupabaseAdmin()) {
  if (!client) {
    return {
      configured: false,
      ready: false,
      tables: {},
    };
  }

  const tables = {};
  let ready = true;

  await Promise.all(
    EXPECTED_SCHEMA_TABLES.map(async (tableName) => {
      try {
        const { error } = await client.from(tableName).select('id', { head: true, count: 'exact' });
        if (error) {
          ready = false;
          tables[tableName] = { exists: false, error: error.message };
        } else {
          tables[tableName] = { exists: true };
        }
      } catch (err) {
        ready = false;
        tables[tableName] = { exists: false, error: err.message };
      }
    })
  );

  return {
    configured: true,
    ready,
    tables,
  };
}

export async function listAppModules(client = getSupabaseAdmin()) {
  if (!client) return { configured: false, items: [] };
  const { data, error } = await client
    .from('app_modules')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return { configured: true, items: data || [] };
}

export async function setModuleEnabled(id, isEnabled, client = getSupabaseAdmin()) {
  if (!client) {
    const err = new Error('Supabase is awaiting configuration.');
    err.statusCode = 503;
    throw err;
  }
  const { data, error } = await client
    .from('app_modules')
    .update({ is_enabled: isEnabled })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const err = new Error('Module not found.');
    err.statusCode = 404;
    throw err;
  }
  return { configured: true, module: data };
}

export async function listRecentAuditLogs(limit = 30, client = getSupabaseAdmin()) {
  if (!client) return { configured: false, items: [] };
  const safeLimit = Math.min(Math.max(Number(limit || 30), 1), 100);
  const { data, error } = await client
    .from('activity_logs')
    .select('id, user_id, module, action, status, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit);
  if (error) throw error;
  return { configured: true, items: data || [] };
}
