import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authService } from '@services/auth/auth.service';
import { signToken } from '@services/auth/jwt.service';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export default async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (request, reply) => {
    const parsed = credentialsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: parsed.error.errors[0]?.message ?? 'Invalid input',
      });
    }

    try {
      const user = await authService.register(parsed.data.email, parsed.data.password);
      const token = signToken(app, { sub: user.id, email: user.email });
      return reply.status(201).send({ token, user: { id: user.id, email: user.email } });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_TAKEN') {
        return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'Email already registered' });
      }
      throw err;
    }
  });

  app.post('/login', async (request, reply) => {
    const parsed = credentialsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: parsed.error.errors[0]?.message ?? 'Invalid input',
      });
    }

    try {
      const user = await authService.validateCredentials(parsed.data.email, parsed.data.password);
      const token = signToken(app, { sub: user.id, email: user.email });
      return reply.send({ token, user: { id: user.id, email: user.email } });
    } catch {
      return reply
        .status(401)
        .send({ statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
    }
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request, reply) => {
    const payload = request.user as { sub: string; email: string };
    return reply.send({ id: payload.sub, email: payload.email });
  });
}
