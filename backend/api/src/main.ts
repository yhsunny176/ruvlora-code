import './instrument'; // must stay first: the GlitchTip (Sentry SDK) client hooks modules as they load
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const isProduction = process.env.NODE_ENV === 'production';
  const fastifyAdapter = new FastifyAdapter({
    // UUIDs stay unique across restarts, so a requestId from a 500 body finds its log line.
    genReqId: () => randomUUID(),
    // Production access logs are pino JSON. Path only: query strings can carry phones and tokens.
    logger: isProduction
      ? {
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              reqId: req.id,
              method: req.method,
              path: req.url.split('?')[0],
            }),
          },
        }
      : true,
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, fastifyAdapter, {
    logger: new ConsoleLogger({ json: isProduction }),
  });

  await configureApp(app);

  // Graceful shutdown
  app.enableShutdownHooks();

  const port = parseInt(process.env.PORT || '4000', 10);
  await app.listen(port, '0.0.0.0');

  logger.log(`🚀 NestJS Fastify API running on http://0.0.0.0:${port}`);
  logger.log(`🩺 Healthcheck probe active on http://0.0.0.0:${port}/health`);
}

bootstrap();
