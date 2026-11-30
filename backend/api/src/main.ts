import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import { MEDIA_MAX_UPLOAD_BYTES } from '@ruvlora/shared';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { isOriginAllowed, parseAllowedOrigins } from './config/cors.config';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const fastifyAdapter = new FastifyAdapter({
    logger: process.env.NODE_ENV !== 'production',
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, fastifyAdapter);

  // Register Multipart for Sharp media uploads
  await app.register(fastifyMultipart, {
    limits: {
      fileSize: MEDIA_MAX_UPLOAD_BYTES, // 20 MB, owner decision for the bulk converter
      files: 1,
    },
  });

  // Security Headers via Fastify Helmet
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

  // CORS Configuration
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

  // Graceful shutdown
  app.enableShutdownHooks();

  const port = parseInt(process.env.PORT || '4000', 10);
  await app.listen(port, '0.0.0.0');

  logger.log(`🚀 NestJS Fastify API running on http://0.0.0.0:${port}`);
  logger.log(`🩺 Healthcheck probe active on http://0.0.0.0:${port}/health`);
}

bootstrap();
