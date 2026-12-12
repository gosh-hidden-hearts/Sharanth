import { Router } from 'express';
import { env } from '../config/env.js';
import { isFirebaseAdminConfigured } from '../config/firebaseAdmin.js';
import { isSupabaseAdminConfigured } from '../config/supabaseAdmin.js';
import { isMegaConfigured } from '../config/megaConfig.js';
import { requireAdminSession } from '../middleware/authMiddleware.js';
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
      adminAuthConfigured: Boolean(env.admin.sharedPassword),
    },
  });
});

router.get('/admin/dashboard', requireAdminSession, (req, res) => {
  res.json({
    ok: true,
    admin: {
      uid: req.authUser.uid,
      email: req.authUser.email,
      role: req.authUser.role,
      authMethod: req.authUser.authMethod,
    },
    integrations: {
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      supabaseConfigured: isSupabaseAdminConfigured(),
      megaConfigured: isMegaConfigured(),
    },
  });
});

router.get('/db/status', requireAdminSession, async (_req, res, next) => {
  try {
    res.json(await verifyDatabaseSchema());
  } catch (error) {
    next(error);
  }
});

router.use('/auth', authRoutes);
router.use('/mega', megaRoutes);
router.use('/memories', requireAdminSession, memoriesRoutes);
router.use('/chat', requireAdminSession, chatRoutes);
router.use('/vault', requireAdminSession, vaultRoutes);
router.use('/quotes', requireAdminSession, quotesRoutes);
router.use('/couple', requireAdminSession, coupleRoutes);
router.use('/modules', requireAdminSession, modulesRoutes);

export default router;
