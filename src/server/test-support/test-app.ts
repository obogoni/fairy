import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { MeterProvider } from '@opentelemetry/sdk-metrics';
import { AppModule } from '../app.module.js';
import type { Clock } from '../common/clock.js';
import type { AssistantProvider } from '../features/assistant/claude.provider.js';
import type { AppConfig } from '../config/config.js';
import { configureApp } from '../configure-app.js';

export const UNREACHABLE_DATABASE_URL = 'postgres://fairy_app:x@127.0.0.1:1/none?sslmode=disable';

/** The mock issuer from compose.yaml (service `oidc`); CI runs it as a service container. */
export const TEST_ISSUER = process.env.TEST_OIDC_ISSUER ?? 'http://localhost:8090/google';
export const TEST_PUBLIC_URL = 'http://localhost:3000';
export const TEST_CLIENT_ID = 'fairy-test';

export interface TestApp {
  app: NestExpressApplication;
  /** Every log line the app wrote, parsed. */
  logs: () => Record<string, unknown>[];
  /** Every log line the app wrote, raw. */
  rawLogs: () => string;
  close: () => Promise<void>;
}

/** The same assembly as main.ts (AppModule.register + configureApp), with logs captured. */
export async function createTestApp(
  overrides: Partial<AppConfig> & Pick<AppConfig, 'DATABASE_URL'>,
  extraControllers: Type[] = [],
  meterProvider = new MeterProvider(),
  clock?: Clock,
  assistantProvider?: AssistantProvider,
): Promise<TestApp> {
  const lines: string[] = [];
  const options = {
    config: {
      APP_ENV: 'test',
      PORT: 0,
      CLIENT_DIST: 'dist/client',
      LOG_LEVEL: 'info',
      PUBLIC_URL: TEST_PUBLIC_URL,
      GOOGLE_ISSUER: TEST_ISSUER,
      GOOGLE_CLIENT_ID: TEST_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: 'fairy-test-secret',
      ...overrides,
    } satisfies AppConfig,
    logDestination: { write: (line: string) => void lines.push(line) },
    meterProvider,
    ...(clock === undefined ? {} : { clock }),
    ...(assistantProvider === undefined ? {} : { assistantProvider }),
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register(options)],
    controllers: extraControllers,
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    bufferLogs: true,
  });
  configureApp(app, options);
  await app.init();
  return {
    app,
    logs: () => lines.map((line) => JSON.parse(line) as Record<string, unknown>),
    rawLogs: () => lines.join(''),
    close: () => app.close(),
  };
}
