import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pluginRegistry } from '@services/plugin/plugin.registry';

const executeSchema = z.object({
  input: z.record(z.unknown()).default({}),
});

export default async function pluginsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (_request, reply) => {
    return reply.send({ plugins: pluginRegistry.list() });
  });

  app.post('/:id/execute', async (request, reply) => {
    const { id } = request.params as { id: string };
    const plugin = pluginRegistry.get(id);

    if (!plugin) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: `Plugin "${id}" not found` });
    }

    const needsApproval = plugin.permissions.some((p) => p.requiresApproval);
    const approved = request.headers['x-permission-granted'] === 'true';

    if (needsApproval && !approved) {
      return reply.status(403).send({
        statusCode: 403,
        error: 'Forbidden',
        message: `Plugin "${id}" requires user permission before it can run.`,
        requiredPermissions: plugin.permissions,
      });
    }

    const parsed = executeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Invalid input' });
    }

    try {
      const result = await pluginRegistry.execute(id, parsed.data.input);
      return reply.send({ result });
    } catch (err) {
      return reply.status(500).send({
        statusCode: 500,
        error: 'Internal Server Error',
        message: err instanceof Error ? err.message : 'Plugin execution failed',
      });
    }
  });
}
