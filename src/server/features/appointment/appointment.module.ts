import { type DynamicModule, Module } from '@nestjs/common';
import type { MeterProvider } from '@opentelemetry/sdk-metrics';
import { AppointmentController } from './appointment.controller.js';
import { AppointmentMetrics } from './appointment.metrics.js';
import { AppointmentService } from './appointment.service.js';

/** Booking, changes and the date-range read (Appointment slice). */
@Module({})
export class AppointmentModule {
  static register(meterProvider: MeterProvider): DynamicModule {
    return {
      module: AppointmentModule,
      controllers: [AppointmentController],
      providers: [
        AppointmentService,
        {
          provide: AppointmentMetrics,
          useValue: new AppointmentMetrics(meterProvider.getMeter('fairy')),
        },
      ],
    };
  }
}
