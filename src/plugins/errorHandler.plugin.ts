import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { logger } from '@utils/logger';

export default fp(async function errorHandlerPlugin(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode ?? 500;

    logger.error({ err: error, path: request.url, method: request.method }, 'Request error');

    reply.status(statusCode).send({
      statusCode,
      error: statusCode === 500 ? 'Internal Server Error' : error.name,
      message: statusCode === 500 ? 'Something went wrong. Please try again.' : error.message,
    });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      statusCode: 404,
      error: 'Not Found',
      message: `Route ${request.method} ${request.url} not found`,
    });
  });
});
