import { Router } from 'express';
import { chatService } from '../services/chat/chatService.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    res.json(await chatService.listRecentMessages(limit));
  } catch (error) {
    next(error);
  }
});

export default router;
