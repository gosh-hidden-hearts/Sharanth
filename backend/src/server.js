import app from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

if (!process.env.VERCEL) {
  const server = app.listen(env.port, () => {
    logger.info(`US Private Universe backend listening on port ${env.port}`, {
      nodeEnv: env.nodeEnv,
    });
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(
        `Port ${env.port} is already in use by another process. Change PORT in backend/.env or stop the process using port ${env.port}.`
      );
      process.exit(1);
    }
    logger.error('Backend server error', { message: error.message });
    process.exit(1);
  });
}

export default app;
