import type { FastifyInstance } from 'fastify';
import { env } from '@config/env';
import authRoutes from './v1/auth.routes';
import chatRoutes from './v1/chat.routes';
import pluginsRoutes from './v1/plugins.routes';

export async function registerRoutes(app: FastifyInstance) {
  const prefix = `/api/${env.API_VERSION}`;

  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  await app.register(authRoutes, { prefix: `${prefix}/auth` });
  await app.register(chatRoutes, { prefix: `${prefix}/chat` });
  await app.register(pluginsRoutes, { prefix: `${prefix}/plugins` });
}
