import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultipart from '@fastify/multipart';
import { MEDIA_MAX_UPLOAD_BYTES } from '@ruvlora/shared';
import { assertProductionSecrets } from './config/app.config';
import { isOriginAllowed, parseAllowedOrigins } from './config/cors.config';

/** Uploads, security headers and CORS: shared by the server (`main.ts`) and Vercel entries. */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  assertProductionSecrets();

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: MEDIA_MAX_UPLOAD_BYTES, // 20 MB, owner decision for the bulk converter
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
}
