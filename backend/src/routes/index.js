import { Router } from 'express';
import { isFirebaseAdminConfigured } from '../config/firebaseAdmin.js';
import { isSupabaseAdminConfigured } from '../config/supabaseAdmin.js';
import { isMegaConfigured } from '../config/megaConfig.js';
import { requireAuthorizedCouple } from '../middleware/authMiddleware.js';
import { verifyDatabaseSchema } from '../services/database/supabaseService.js';
import authRoutes from './authRoutes.js';
import megaRoutes from './megaRoutes.js';
import memoriesRoutes from './memoriesRoutes.js';
import chatRoutes from './chatRoutes.js';
import vaultRoutes from './vaultRoutes.js';
import quotesRoutes from './quotesRoutes.js';
import coupleRoutes from './coupleRoutes.js';
import modulesRoutes from './modulesRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'us-private-universe-backend',
    phase: 'Phase 10 - Core Modules Ready',
    integrations: {
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      supabaseConfigured: isSupabaseAdminConfigured(),
      megaConfigured: isMegaConfigured(),
    },
  });
});

router.get('/db/status', requireAuthorizedCouple, async (_req, res, next) => {
  try {
    res.json(await verifyDatabaseSchema());
  } catch (error) {
    next(error);
  }
});

router.use('/mega', megaRoutes);
router.use('/auth', requireAuthorizedCouple, authRoutes);
router.use('/memories', requireAuthorizedCouple, memoriesRoutes);
router.use('/chat', requireAuthorizedCouple, chatRoutes);
router.use('/vault', requireAuthorizedCouple, vaultRoutes);
router.use('/quotes', requireAuthorizedCouple, quotesRoutes);
router.use('/couple', requireAuthorizedCouple, coupleRoutes);
router.use('/modules', requireAuthorizedCouple, modulesRoutes);

export default router;
