import { Router } from 'express';
import {
  bootstrapProfile,
  getAuditLogs,
  getSession,
  logoutSession,
} from '../controllers/authController.js';

const router = Router();
router.get('/session', getSession);
router.post('/bootstrap-profile', bootstrapProfile);
router.post('/logout', logoutSession);
router.get('/audit-logs', getAuditLogs);

export default router;
