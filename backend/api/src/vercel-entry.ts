import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppModule } from './app.module';
import { isOriginAllowed, parseAllowedOrigins } from './config/cors.config';

let cachedApp: NestFastifyApplication | null = null;

async function getServerlessApp(): Promise<NestFastifyApplication> {
  if (cachedApp) {
    return cachedApp;
  }

  const fastifyAdapter = new FastifyAdapter({
    logger: false,
    trustProxy: true,
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, fastifyAdapter);

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: [`'self'`],
        styleSrc: [`'self'`, `'unsafe-inline'`],
        imgSrc: [`'self'`, 'data:', 'https:'],
        scriptSrc: [`'self'`],
      },
    },
    crossOriginEmbedderPolicy: false,
    frameguard: { action: 'deny' },
  });

  const allowedOrigins = parseAllowedOrigins();
  app.enableCors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOrigins, process.env.NODE_ENV)) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS policy'), false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  cachedApp = app;
  return app;
}

/**
 * Vercel Serverless Function entrypoint for `ruvlora-api` (pre-VPS production test).
 * Leaves `src/main.ts` completely intact for Docker / Dokploy VPS deployment.
 */
export default async function vercelHandler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const app = await getServerlessApp();
  const fastifyInstance = app.getHttpAdapter().getInstance();
  fastifyInstance.server.emit('request', req, res);
}
