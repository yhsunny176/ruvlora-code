import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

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

  await configureApp(app);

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
