import { Router } from 'express';
import { z } from 'zod';
import { vaultService } from '../services/vault/vaultService.js';
import { resolveCoupleUser } from '../utils/resolvePartnerUser.js';

const router = Router();

const encryptedRecordSchema = z
  .object({
    category: z.enum(['password', 'note', 'personal_id', 'document', 'private_text']).default('note'),
    encrypted_payload: z.string().min(16).max(50000),
    iv: z.string().min(8).max(120),
    kdf_salt: z.string().min(8).max(120),
    kdf_params: z
      .object({
        algorithm: z.literal('PBKDF2'),
        hash: z.literal('SHA-256'),
        iterations: z.number().int().min(100000).max(1000000),
      })
      .default({ algorithm: 'PBKDF2', hash: 'SHA-256', iterations: 310000 }),
    encryption_version: z.literal('aes-256-gcm-v1').default('aes-256-gcm-v1'),
    is_locked_sensitive: z.boolean().default(true),
  })
  .strict();

const updateRecordSchema = encryptedRecordSchema.partial();

router.get('/', async (req, res, next) => {
  try {
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.json({ configured: false, items: [] });
    }
    return res.json(await vaultService.listOwnerRecords(profile.id));
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = encryptedRecordSchema.parse(req.body || {});
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Supabase user profile is awaiting configuration.' });
    }
    const result = await vaultService.createOwnerRecord(profile.id, payload);
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const payload = updateRecordSchema.parse(req.body || {});
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Supabase user profile is awaiting configuration.' });
    }
    return res.json(await vaultService.updateOwnerRecord(profile.id, req.params.id, payload));
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Supabase user profile is awaiting configuration.' });
    }
    return res.json(await vaultService.deleteOwnerRecord(profile.id, req.params.id));
  } catch (error) {
    return next(error);
  }
});

export default router;
