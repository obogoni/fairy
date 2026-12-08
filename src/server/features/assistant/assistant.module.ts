import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { MeterProvider } from '@opentelemetry/sdk-metrics';
import { PinoLogger } from 'nestjs-pino';
import type { AppConfig } from '../../config/config.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantMetrics } from './assistant.metrics.js';
import { AssistantService } from './assistant.service.js';
import { ASSISTANT_PROVIDER, type AssistantProvider, ClaudeProvider } from './claude.provider.js';
import { TurnCap } from './turn-cap.js';

const APP_ENV = Symbol('APP_ENV');

/** A production start with no key is odd but handled: every turn answers 503. */
@Injectable()
class UnconfiguredWarning implements OnApplicationBootstrap {
  constructor(
    @Inject(APP_ENV) private readonly appEnv: AppConfig['APP_ENV'],
    @Inject(ASSISTANT_PROVIDER) private readonly provider: AssistantProvider | null,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('AssistantModule');
  }

  onApplicationBootstrap(): void {
    if (this.appEnv === 'production' && this.provider === null) {
      this.logger.warn('assistant.unconfigured');
    }
  }
}

export interface AssistantOptions {
  config: AppConfig;
  meterProvider: MeterProvider;
  /** Tests pass a fake; otherwise Claude when `ANTHROPIC_API_KEY` is set, else none. */
  provider?: AssistantProvider;
}

/** The assistant's turn endpoint (Assistant slice, #41). */
@Module({})
export class AssistantModule {
  static register({ config, meterProvider, provider }: AssistantOptions): DynamicModule {
    const key = config.ANTHROPIC_API_KEY;
    return {
      module: AssistantModule,
      controllers: [AssistantController],
      providers: [
        AssistantService,
        TurnCap,
        UnconfiguredWarning,
        { provide: APP_ENV, useValue: config.APP_ENV },
        {
          provide: ASSISTANT_PROVIDER,
          useValue: provider ?? (key === undefined ? null : new ClaudeProvider(key)),
        },
        {
          provide: AssistantMetrics,
          useValue: new AssistantMetrics(meterProvider.getMeter('fairy')),
        },
      ],
    };
  }
}
