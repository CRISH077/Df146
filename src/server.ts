import { buildApp } from './app';
import { env } from '@config/env';
import { logger } from '@utils/logger';

async function main() {
  const app = await buildApp();

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    logger.info(`🚀 KISU backend running at http://${env.HOST}:${env.PORT}`);
    logger.info(`📡 API base: http://${env.HOST}:${env.PORT}/api/${env.API_VERSION}`);
    logger.info(`🔌 WebSocket: ws://${env.HOST}:${env.PORT}/ws`);
  } catch (err) {
    logger.error(err);
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason: unknown) => {
  logger.error({ reason }, 'Unhandled promise rejection');
});

main().catch((err: unknown) => {
  logger.error(err, 'Fatal error during startup');
  process.exit(1);
});
