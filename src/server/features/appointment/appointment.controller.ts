import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  type Appointment,
  type AppointmentsQuery,
  appointmentsQuerySchema,
  type AppointmentsResponse,
  createAppointmentRequestSchema,
  type NewAppointment,
} from '../../../shared/appointment.js';
import { TenantId } from '../../common/session.decorators.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AppointmentService } from './appointment.service.js';

@Controller('appointments')
export class AppointmentController {
  constructor(private readonly appointments: AppointmentService) {}

  @Get()
  async list(
    @TenantId() tenantId: string,
    @Query(new ZodValidationPipe(appointmentsQuerySchema)) query: AppointmentsQuery,
  ): Promise<AppointmentsResponse> {
    return { appointments: await this.appointments.list(tenantId, query.from, query.to) };
  }

  /** `201` for a new booking; `200` with the stored appointment for a repeated submission. */
  @Post()
  async book(
    @TenantId() tenantId: string,
    @Body(new ZodValidationPipe(createAppointmentRequestSchema)) body: NewAppointment,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ appointment: Appointment }> {
    const result = await this.appointments.book(tenantId, body);
    res.status(result.repeated ? 200 : 201);
    return { appointment: result.appointment };
  }
}
