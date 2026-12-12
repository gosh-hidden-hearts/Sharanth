import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }

        if (env.nodeEnv === 'development') {
          try {
            const url = new URL(origin);
            const isPrivateLan = /^(10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168\.\d{1,3})\.\d{1,3}$/.test(url.hostname);
            if (url.protocol === 'http:' && isPrivateLan) {
              return callback(null, true);
            }
          } catch {
            // Fall through to the CORS rejection below.
          }
        }

        return callback(new Error('Origin not permitted by CORS policy.'));
      },
      credentials: true,
    })
  );
  app.use(
    rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMaxRequests,
      skip: (req) =>
        req.path === '/api/health' ||
        req.path === '/api/auth/admin/session' ||
        req.path.startsWith('/api/mega/stream/'),
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: 'Too many requests. Please wait a moment before trying again.',
      },
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.use('/api', apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
