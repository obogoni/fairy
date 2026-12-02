import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  createWorkplaceRequestSchema,
  type Workplace,
  type WorkplacesResponse,
} from '../../../shared/workplace.js';
import { TenantId } from '../../common/session.decorators.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { WorkplaceService } from './workplace.service.js';

@Controller('workplaces')
export class WorkplaceController {
  constructor(private readonly workplaces: WorkplaceService) {}

  @Get()
  async list(@TenantId() tenantId: string): Promise<WorkplacesResponse> {
    return { workplaces: await this.workplaces.list(tenantId) };
  }

  @Post()
  create(
    @TenantId() tenantId: string,
    @Body(new ZodValidationPipe(createWorkplaceRequestSchema)) body: { name: string },
  ): Promise<Workplace> {
    return this.workplaces.create(tenantId, body.name);
  }
}
