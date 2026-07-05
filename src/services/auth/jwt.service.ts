import type { FastifyInstance } from 'fastify';
import type { JwtPayload } from '../../types';

export function signToken(app: FastifyInstance, payload: JwtPayload): string {
  return app.jwt.sign(payload);
}

export function verifyToken(app: FastifyInstance, token: string): JwtPayload {
  return app.jwt.verify<JwtPayload>(token);
}
