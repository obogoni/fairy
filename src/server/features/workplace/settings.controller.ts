import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  type Settings,
  type UpdateSettingsRequest,
  updateSettingsRequestSchema,
} from '../../../shared/settings.js';
import { TenantId } from '../../common/session.decorators.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@TenantId() tenantId: string): Promise<Settings> {
    return this.settings.get(tenantId);
  }

  @Patch()
  update(
    @TenantId() tenantId: string,
    @Body(new ZodValidationPipe(updateSettingsRequestSchema)) body: UpdateSettingsRequest,
  ): Promise<Settings> {
    return this.settings.update(tenantId, body);
  }
}
