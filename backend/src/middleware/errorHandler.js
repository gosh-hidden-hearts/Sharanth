import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  const isZod = err?.name === 'ZodError';
  const status = isZod ? 400 : err.statusCode || err.status || 500;
  const clientMessage = isZod
    ? err.issues?.[0]?.message || 'Invalid request input.'
    : status >= 500 && status !== 503
      ? 'Internal server error.'
      : err.message;

  logger.error('Request failed', {
    method: req.method,
    path: req.originalUrl,
    status,
    message: err.message,
  });

  res.status(status).json({
    error: clientMessage,
  });
}
