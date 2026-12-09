import multer from 'multer';
import { env } from '../config/env.js';

const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'application/pdf'];

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const allowed = ALLOWED_MIME_PREFIXES.some((prefix) => file.mimetype.startsWith(prefix));
    if (!allowed) {
      const err = new Error('Unsupported file type. Allowed: images, videos, and PDF files.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});
