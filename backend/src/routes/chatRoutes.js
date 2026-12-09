import { Router } from 'express';
import { z } from 'zod';
import { chatService } from '../services/chat/chatService.js';
import { uploadMiddleware } from '../middleware/uploadValidator.js';
import { resolveCoupleUser } from '../utils/resolvePartnerUser.js';

const router = Router();

const sendMessageSchema = z.object({
  body: z.string().max(4000).optional().default(''),
  reply_to_id: z.string().uuid().optional().nullable(),
});

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    const profile = await resolveCoupleUser(req.authUser);
    const result = await chatService.listRecentMessages(limit);
    res.json({
      ...result,
      currentUserId: profile?.id || null,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', uploadMiddleware.single('file'), async (req, res, next) => {
  try {
    const parsed = sendMessageSchema.parse({
      body: req.body?.body || '',
      reply_to_id: req.body?.reply_to_id || null,
    });
    if (!parsed.body.trim() && !req.file) {
      return res.status(400).json({ error: 'Message text or file attachment is required.' });
    }

    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Database user profile is awaiting configuration.' });
    }

    const result = await chatService.sendMessage({
      senderId: profile.id,
      body: parsed.body,
      replyToId: parsed.reply_to_id,
      file: req.file || null,
    });
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Database user profile is awaiting configuration.' });
    }
    return res.json(await chatService.markAsRead(req.params.id, profile.id));
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const profile = await resolveCoupleUser(req.authUser);
    if (!profile) {
      return res.status(503).json({ error: 'Database user profile is awaiting configuration.' });
    }
    return res.json(await chatService.deleteMessage(req.params.id, profile.id));
  } catch (error) {
    return next(error);
  }
});

export default router;
