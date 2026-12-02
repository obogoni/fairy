import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller.js';
import { SettingsService } from './settings.service.js';
import { WorkplaceController } from './workplace.controller.js';
import { WorkplaceService } from './workplace.service.js';

/** Workplaces and the dentist's settings (Workplace slice). */
@Module({
  controllers: [WorkplaceController, SettingsController],
  providers: [WorkplaceService, SettingsService],
})
export class WorkplaceModule {}
