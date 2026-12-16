import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import { Logger } from 'nestjs-pino';
import type { AppOptions } from './app.module.js';
import { jsonOnly } from './common/json-only.middleware.js';
import { httpLogger } from './logging/logging.module.js';
import { httpMetrics } from './metrics/http-metrics.js';

/** Everything main.ts and the test harness both apply to the app, so they can't drift. */
export function configureApp(
  app: NestExpressApplication,
  { config, logDestination, meterProvider }: AppOptions,
): void {
  // First, so every request writes one line, static files included.
  app.use(httpLogger(config, logDestination));
  // Right after it, for the same reason: one duration per request.
  app.use(httpMetrics(meterProvider.getMeter('fairy'), config.APP_COLOR));
  app.useLogger(app.get(Logger));
  app.disable('x-powered-by');
  // JSON only: mutations accept application/json and nothing else (framework.md).
  app.use(jsonOnly);
  // A turn may carry up to two screenshots (SHOT-16). This parser reads that route's body first;
  // the global one skips a body already read, so every other route keeps 100 kB.
  app.use('/assistant/turns', json({ limit: '6mb' }));
  app.useBodyParser('json', { limit: '100kb' });
  // Unsigned: the session cookie is a random token, checked against its hash in the database.
  app.use(cookieParser());
  // Vite's hashed files never change, so they cache for a year. Registered before the routes.
  app.useStaticAssets(join(resolve(config.CLIENT_DIST), 'assets'), {
    prefix: '/assets/',
    index: false,
    fallthrough: false,
    immutable: true,
    maxAge: '365d',
  });
  app.enableShutdownHooks();
}
