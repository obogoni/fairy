import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import type { AssistantTurnRequest, AssistantTurnResponse } from '../../../shared/assistant.js';
import { todayIn } from '../../../shared/local-date.js';
import { settingsSchema } from '../../../shared/settings.js';
import { type Clock, CLOCK } from '../../common/clock.js';
import { ProblemException } from '../../common/problem.exception.js';
import { tenants } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';
import { listIn } from '../workplace/workplace.service.js';
import { AssistantMetrics, type TurnOutcome } from './assistant.metrics.js';
import { ASSISTANT_PROVIDER, type AssistantProvider } from './claude.provider.js';
import type { TurnContext } from './outcome.js';
import { TurnCap } from './turn-cap.js';
import { nextTranscript, runTurn, TurnFailure, type TurnUsage } from './turn.js';

const NO_USAGE: TurnUsage = { providerCalls: 0, inputTokens: 0, outputTokens: 0 };

/** Why a turn answered 503: no key configured, or how the provider's turn failed. */
type UnavailableReason = 'no_key' | TurnFailure['reason'];

/** Reads the agenda under the tenant, holds the daily cap, runs the turn, and logs and counts it. */
@Injectable()
export class AssistantService {
  constructor(
    private readonly tenantDb: TenantDb,
    private readonly logger: PinoLogger,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ASSISTANT_PROVIDER) private readonly provider: AssistantProvider | null,
    private readonly cap: TurnCap,
    private readonly metrics: AssistantMetrics,
  ) {
    this.logger.setContext(AssistantService.name);
  }

  /** One short transaction, closed before the provider is called (D4). */
  private context(tenantId: string): Promise<TurnContext> {
    return this.tenantDb.withTenant(tenantId, async (tx) => {
      const [row] = await tx
        .select({
          defaultDurationMinutes: tenants.defaultDurationMinutes,
          timeZone: tenants.timeZone,
        })
        .from(tenants);
      const settings = settingsSchema.parse(row);
      const workplaces = await listIn(tx);
      return {
        today: todayIn(settings.timeZone, this.clock.now()),
        timeZone: settings.timeZone,
        defaultDurationMinutes: settings.defaultDurationMinutes,
        workplaces: workplaces.map(({ id, name }) => ({ id, name })),
      };
    });
  }

  /**
   * The one `assistant.turn` line and the metrics: chosen fields only, never typed text. An
   * `unavailable` line also says why, from a fixed set, so a refused key reads apart from a timeout.
   */
  private end(
    tenantId: string,
    started: number,
    outcome: TurnOutcome,
    usage: TurnUsage,
    reason?: UnavailableReason,
  ): void {
    const ms = Math.round(performance.now() - started);
    this.logger.info(
      {
        outcome,
        ...(reason === undefined ? {} : { reason }),
        ms,
        providerCalls: usage.providerCalls,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        tenantId,
      },
      'assistant.turn',
    );
    this.metrics.record(outcome, ms / 1000, outcome === 'proposal' ? 'book' : undefined);
  }

  async turn(tenantId: string, request: AssistantTurnRequest): Promise<AssistantTurnResponse> {
    const started = performance.now();
    const unavailable = (reason: UnavailableReason, usage: TurnUsage) => {
      this.end(tenantId, started, 'unavailable', usage, reason);
      return new ProblemException(503, 'service_unavailable', 'Assistant unavailable');
    };
    if (this.provider === null) {
      throw unavailable('no_key', NO_USAGE);
    }
    const context = await this.context(tenantId);
    if (!this.cap.take(tenantId, context.today)) {
      this.end(tenantId, started, 'capped', NO_USAGE);
      throw new ProblemException(429, 'too_many_requests', 'Daily assistant limit reached');
    }
    let result;
    try {
      result = await runTurn({
        context,
        transcript: request.transcript,
        message: request.message,
        provider: this.provider,
      });
    } catch (error) {
      if (error instanceof TurnFailure) {
        throw unavailable(error.reason, error.usage);
      }
      throw error;
    }
    const { outcome, ...usage } = result;
    this.end(tenantId, started, outcome.type, usage);
    return { transcript: nextTranscript(request.transcript, request.message, outcome), outcome };
  }
}
