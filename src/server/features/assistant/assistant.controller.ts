import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  type AssistantTurnRequest,
  assistantTurnRequestSchema,
  type AssistantTurnResponse,
} from '../../../shared/assistant.js';
import { TenantId } from '../../common/session.decorators.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AssistantService } from './assistant.service.js';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  /** One turn: a proposal, a question or nothing. Nothing is saved (D1). */
  @Post('turns')
  @HttpCode(200)
  turn(
    @TenantId() tenantId: string,
    @Body(new ZodValidationPipe(assistantTurnRequestSchema)) body: AssistantTurnRequest,
  ): Promise<AssistantTurnResponse> {
    return this.assistant.turn(tenantId, body);
  }
}
