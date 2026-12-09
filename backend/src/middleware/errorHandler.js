import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || err.status || 500;
  logger.error('Request failed', {
    method: req.method,
    path: req.originalUrl,
    status,
    message: err.message,
  });

  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : err.message,
  });
}
