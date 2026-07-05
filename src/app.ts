import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import { env } from '@config/env';
import { loggerOptions } from '@utils/logger';
import authPlugin from '@plugins/auth.plugin';
import rateLimitPlugin from '@plugins/rateLimit.plugin';
import errorHandlerPlugin from '@plugins/errorHandler.plugin';
import websocketPlugin from '@plugins/websocket.plugin';
import { registerRoutes } from '@routes/index';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: loggerOptions,
    trustProxy: true,
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  });
  await app.register(sensible);

  // Order matters: error handling first so later plugins/routes are covered,
  // then auth (decorates `authenticate`), then rate limiting, then websocket.
  await app.register(errorHandlerPlugin);
  await app.register(authPlugin);
  await app.register(rateLimitPlugin);
  await app.register(websocketPlugin);

  await registerRoutes(app);

  return app;
}
