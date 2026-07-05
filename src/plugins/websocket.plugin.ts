import fp from 'fastify-plugin';
import websocket from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';
import { logger } from '@utils/logger';

/**
 * Registers WebSocket support and a `/ws` endpoint used for pushing
 * real-time agent status events to the client (e.g. "Planning...",
 * "Searching...", "Generating..." as described in the UX spec).
 * Chat content itself streams over SSE (see chat.routes.ts); this
 * channel is for out-of-band progress/status events.
 */
export default fp(async function websocketPlugin(app: FastifyInstance) {
  await app.register(websocket);

  await app.register(async (instance) => {
    // Note: @fastify/websocket v10+ passes the raw `ws` WebSocket as the
    // first argument directly (no more `.socket` wrapper from older versions).
    instance.get('/ws', { websocket: true }, (socket) => {
      logger.info('WebSocket client connected');

      socket.on('message', (raw: Buffer) => {
        try {
          const message = JSON.parse(raw.toString());
          logger.debug({ message }, 'WS message received');
          // Echo for now — the agent runtime will publish real status
          // events onto this connection in a later milestone.
          socket.send(JSON.stringify({ type: 'ack', received: message }));
        } catch {
          socket.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
        }
      });

      socket.on('close', () => {
        logger.info('WebSocket client disconnected');
      });
    });
  });
});
