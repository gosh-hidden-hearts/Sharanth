import { Router } from 'express';
import { getAuthorizedUserProfile } from '../services/auth/authService.js';
import { vaultService } from '../services/vault/vaultService.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const profile = await getAuthorizedUserProfile(req.authUser.uid);
    if (!profile) {
      return res.json({ configured: false, items: [] });
    }
    return res.json(await vaultService.listOwnerRecords(profile.id));
  } catch (error) {
    return next(error);
  }
});

export default router;
