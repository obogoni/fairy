import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import type { AppConfig } from '../config/config.js';

/**
 * The app's meter provider, pushing to Alloy on the VM every 60 s (ADR 0008). Metrics only: no
 * traces and no auto-instrumentation (observability.md). Without an endpoint (local, test) it has
 * no reader, so what the app records goes nowhere.
 */
export function startMetrics(config: AppConfig): MeterProvider {
  const endpoint = config.OTEL_EXPORTER_OTLP_ENDPOINT;
  return new MeterProvider({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: 'fairy',
      'deployment.environment.name': config.APP_ENV,
    }),
    readers:
      endpoint === undefined
        ? []
        : [
            new PeriodicExportingMetricReader({
              exporter: new OTLPMetricExporter({
                url: `${endpoint.replace(/\/$/, '')}/v1/metrics`,
              }),
              exportIntervalMillis: 60_000,
            }),
          ],
  });
}

const METER_PROVIDER = Symbol('METER_PROVIDER');

/** Pushes the last metrics when the app shuts down, so a deploy's old color loses none. */
@Injectable()
class MetricsShutdown implements OnApplicationShutdown {
  constructor(@Inject(METER_PROVIDER) private readonly meterProvider: MeterProvider) {}

  async onApplicationShutdown(): Promise<void> {
    await this.meterProvider.shutdown();
  }
}

@Module({})
export class MetricsModule {
  static register(meterProvider: MeterProvider): DynamicModule {
    return {
      module: MetricsModule,
      providers: [{ provide: METER_PROVIDER, useValue: meterProvider }, MetricsShutdown],
    };
  }
}
