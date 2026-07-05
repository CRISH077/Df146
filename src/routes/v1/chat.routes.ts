import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getProvider, listProviders } from '@services/ai/provider.factory';
import { FREE_MODELS, FREE_MODEL_INFO } from '@services/ai/providers/openrouter.provider';
import type { AIProvider, AIProviderName } from '../../types';

const chatSchema = z.object({
  provider: z.enum(['openai', 'openrouter']).optional(),
  model: z.string().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant', 'tool']),
        content: z.string(),
      })
    )
    .min(1),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().optional(),
});

export default async function chatRoutes(app: FastifyInstance) {
  // All chat routes require an authenticated user.
  app.addHook('preHandler', app.authenticate);

  app.get('/providers', async (_request, reply) => {
    return reply.send({ providers: listProviders() });
  });

  /** Free-tier OpenRouter models KISU is allowed to call. See openrouter.provider.ts. */
  app.get('/models', async (_request, reply) => {
    const models = FREE_MODELS.map((id) => ({ id, ...FREE_MODEL_INFO[id] }));
    return reply.send({ models });
  });

  /**
   * SSE streaming chat completion.
   * The client should open this with EventSource (GET) or fetch with
   * a ReadableStream reader; here we use POST + manual SSE headers so
   * the full message history can be sent in the body.
   */
  app.post('/completions', async (request, reply) => {
    const parsed = chatSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: parsed.error.errors[0]?.message ?? 'Invalid input',
      });
    }

    const { provider: providerName, ...chatRequest } = parsed.data;

    let provider: AIProvider;
    try {
      provider = getProvider(providerName as AIProviderName | undefined);
    } catch (err) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: err instanceof Error ? err.message : 'Unknown provider',
      });
    }

    if (!provider.isConfigured()) {
      return reply.status(503).send({
        statusCode: 503,
        error: 'Service Unavailable',
        message: `Provider "${provider.name}" is not configured on the server.`,
      });
    }

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });

    try {
      for await (const chunk of provider.streamChat(chatRequest)) {
        reply.raw.write(`data: ${JSON.stringify(chunk)}\n\n`);
        if (chunk.type === 'done' || chunk.type === 'error') break;
      }
    } catch (err) {
      reply.raw.write(
        `data: ${JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : 'Stream failed' })}\n\n`
      );
    } finally {
      reply.raw.end();
    }
  });
}
