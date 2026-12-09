import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import type { MeterProvider } from '@opentelemetry/sdk-metrics';
import type { DestinationStream } from 'pino';
import { type Clock, ClockModule } from './common/clock.js';
import { NoStoreInterceptor } from './common/no-store.interceptor.js';
import { ProblemFilter } from './common/problem.filter.js';
import type { AppConfig } from './config/config.js';
import { DbModule } from './db/db.module.js';
import { AppointmentModule } from './features/appointment/appointment.module.js';
import type { AssistantProvider } from './features/assistant/claude.provider.js';
import { AssistantModule } from './features/assistant/assistant.module.js';
import { HealthModule } from './features/health/health.module.js';
import { SpaModule } from './features/spa/spa.module.js';
import { TenantModule } from './features/tenant/tenant.module.js';
import { WorkplaceModule } from './features/workplace/workplace.module.js';
import { loggingModule } from './logging/logging.module.js';
import { MetricsModule } from './metrics/metrics.js';

export interface AppOptions {
  config: AppConfig;
  /** Where log lines go; tests capture them. Defaults to stdout. */
  logDestination?: DestinationStream;
  /** Where HTTP metrics go (metrics.ts). Tests pass one without a reader, or one they read. */
  meterProvider: MeterProvider;
  /** Where the server reads "now". Defaults to the system clock; tests set an instant. */
  clock?: Clock;
  /** The assistant's model. Defaults to Claude when `ANTHROPIC_API_KEY` is set; tests pass a fake. */
  assistantProvider?: AssistantProvider;
}

@Module({})
export class AppModule {
  static register({
    config,
    logDestination,
    meterProvider,
    clock,
    assistantProvider,
  }: AppOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, validate: () => config }),
        loggingModule(config, logDestination),
        MetricsModule.register(meterProvider),
        ClockModule.register(clock),
        DbModule,
        HealthModule,
        TenantModule,
        WorkplaceModule,
        AppointmentModule.register(meterProvider),
        AssistantModule.register({
          config,
          meterProvider,
          ...(assistantProvider === undefined ? {} : { provider: assistantProvider }),
        }),
        // Last: its catch-all GET must not shadow any API route.
        SpaModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: ProblemFilter },
        { provide: APP_INTERCEPTOR, useClass: NoStoreInterceptor },
      ],
    };
  }
}
