import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import {
  adminLogin,
  adminLogout,
  bootstrapProfile,
  devAdminSession,
  getAdminSession,
  getAuditLogs,
  getSession,
  logoutSession,
} from '../controllers/authController.js';
import {
  requireAdminSession,
  requireAuthenticatedSession,
} from '../middleware/authMiddleware.js';

const adminLoginRateLimiter = rateLimit({
  windowMs: env.admin.loginRateLimitWindowMs,
  max: env.admin.loginRateLimitMaxAttempts,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many Admin login attempts. Please wait a few minutes before trying again.',
  },
});

const router = Router();

router.post('/admin/login', adminLoginRateLimiter, adminLogin);
router.get('/admin/session', getAdminSession);
router.post('/admin/dev-session', devAdminSession);
router.post('/admin/logout', adminLogout);

router.get('/session', requireAuthenticatedSession, getSession);
router.post('/logout', requireAuthenticatedSession, logoutSession);

router.post('/bootstrap-profile', requireAdminSession, bootstrapProfile);
router.get('/audit-logs', requireAdminSession, getAuditLogs);

export default router;
