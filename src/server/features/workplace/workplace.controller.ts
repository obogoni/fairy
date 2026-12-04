import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  type ArchiveWorkplaceRequest,
  archiveWorkplaceRequestSchema,
  createWorkplaceRequestSchema,
  type Workplace,
  type WorkplacesQuery,
  workplacesQuerySchema,
  type WorkplacesResponse,
} from '../../../shared/workplace.js';
import { TenantId } from '../../common/session.decorators.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { WorkplaceService } from './workplace.service.js';

@Controller('workplaces')
export class WorkplaceController {
  constructor(private readonly workplaces: WorkplaceService) {}

  @Get()
  async list(
    @TenantId() tenantId: string,
    @Query(new ZodValidationPipe(workplacesQuerySchema)) query: WorkplacesQuery,
  ): Promise<WorkplacesResponse> {
    return {
      workplaces: await this.workplaces.list(tenantId, query.archived === 'include'),
    };
  }

  @Post()
  create(
    @TenantId() tenantId: string,
    @Body(new ZodValidationPipe(createWorkplaceRequestSchema)) body: { name: string },
  ): Promise<Workplace> {
    return this.workplaces.create(tenantId, body.name);
  }

  /** `200` with the archived workplace; `409 archive_unconfirmed` until it is confirmed. */
  @Post(':id/archive')
  @HttpCode(200)
  async archive(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(archiveWorkplaceRequestSchema)) body: ArchiveWorkplaceRequest,
  ): Promise<{ workplace: Workplace }> {
    return { workplace: await this.workplaces.archive(tenantId, id, body.confirmed) };
  }
}
