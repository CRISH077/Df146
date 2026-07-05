import pino from 'pino';
import { env } from '@config/env';

/**
 * Shared logger config. Exported separately from the `logger` instance
 * so Fastify can build its own internal pino logger from these exact
 * options (via `Fastify({ logger: loggerOptions })`) instead of being
 * handed a pre-built pino instance. Passing an instance directly causes
 * a TypeScript generic mismatch between pino's Logger type and Fastify's
 * FastifyBaseLogger type under strict mode, even though they're
 * functionally identical at runtime.
 */
export const loggerOptions: pino.LoggerOptions = {
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport:
    env.NODE_ENV === 'production'
      ? undefined
      : {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname',
          },
        },
};

/** Standalone logger for use outside Fastify's request lifecycle (services, providers, server bootstrap). */
export const logger = pino(loggerOptions);
