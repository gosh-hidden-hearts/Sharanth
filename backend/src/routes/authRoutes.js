import { Router } from 'express';
import { bootstrapProfile, getSession, logoutSession } from '../controllers/authController.js';

const router = Router();
router.get('/session', getSession);
router.post('/bootstrap-profile', bootstrapProfile);
router.post('/logout', logoutSession);

export default router;
