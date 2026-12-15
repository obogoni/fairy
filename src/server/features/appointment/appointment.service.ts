import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PinoLogger } from 'nestjs-pino';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';
import type {
  Appointment,
  AppointmentChange,
  AppointmentStatus,
  NewAppointment,
  StatusChange,
} from '../../../shared/appointment.js';
import { addDays } from '../../../shared/local-date.js';
import { type Clock, CLOCK, tenantNow } from '../../common/clock.js';
import { serializeError } from '../../common/errors.js';
import { ProblemException } from '../../common/problem.exception.js';
import type { Tx } from '../../db/drizzle.js';
import { lockTenant, TenantDb } from '../../db/tenant-db.js';
import { AppointmentMetrics } from './appointment.metrics.js';
import { OverlapException } from './overlap.exception.js';

/** One submission, one appointment (door 2, D6). */
const SUBMISSION_CONSTRAINT = 'appointments_tenant_submission';

/** The columns an appointment answers with: the date as `YYYY-MM-DD`, the start as `HH:MM`. */
const COLUMNS = sql`id, workplace_id, patient_name, patient_phone,
  to_char(local_date, 'YYYY-MM-DD') as local_date,
  to_char(local_start, 'HH24:MI') as local_start,
  duration_minutes, status`;

/** Date, start, then creation: the order every list of appointments uses. */
const ORDER = sql`order by local_date, local_start, created_at, id`;

type Row = {
  id: string;
  workplace_id: string;
  patient_name: string;
  patient_phone: string | null;
  local_date: string;
  local_start: string;
  duration_minutes: number;
  status: AppointmentStatus;
};

/** The fields a move or a correction replaces, in the order they are logged. */
const FIELDS = [
  'patientName',
  'patientPhone',
  'workplaceId',
  'localDate',
  'localStart',
  'durationMinutes',
] as const;

function toAppointment(row: Row): Appointment {
  return {
    id: row.id,
    workplaceId: row.workplace_id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    localDate: row.local_date,
    localStart: row.local_start,
    durationMinutes: row.duration_minutes,
    status: row.status,
  };
}

async function bySubmission(tx: Tx, submissionId: string): Promise<Appointment | undefined> {
  const result = await tx.execute<Row>(
    sql`select ${COLUMNS} from appointments where submission_id = ${submissionId}`,
  );
  const row = result.rows[0];
  return row === undefined ? undefined : toAppointment(row);
}

/**
 * The tenant's scheduled appointments dated `from` to `to`, both included, soonest first; RLS
 * limits it to the tenant. The assistant's search reads them.
 */
export async function scheduledIn(tx: Tx, from: string, to: string): Promise<Appointment[]> {
  const result = await tx.execute<Row>(
    sql`select ${COLUMNS} from appointments
        where local_date between ${from}::date and ${to}::date and status = 'scheduled' ${ORDER}`,
  );
  return result.rows.map(toAppointment);
}

/** The tenant's appointment with this id; RLS hides any other tenant's. */
export async function byId(tx: Tx, id: string): Promise<Appointment | undefined> {
  if (!z.uuid().safeParse(id).success) {
    return undefined;
  }
  const result = await tx.execute<Row>(sql`select ${COLUMNS} from appointments where id = ${id}`);
  const row = result.rows[0];
  return row === undefined ? undefined : toAppointment(row);
}

function notFound(): ProblemException {
  return new ProblemException(404, 'not_found', 'Appointment not found');
}

type Time = Pick<Appointment, 'localDate' | 'localStart' | 'durationMinutes'>;

/**
 * Appointments of the tenant that occupy time intersecting `time`, at any workplace (D7):
 * scheduled and missed ones, never cancelled ones, and never the appointment `except` itself.
 * Times are the local date plus the clock time; the days around are read too, so one running past
 * midnight counts. Touching ends do not intersect.
 */
async function collisions(tx: Tx, time: Time, except?: string): Promise<Appointment[]> {
  const start = sql`(${time.localDate}::date + ${time.localStart}::time)`;
  const end = sql`(${start} + ${time.durationMinutes} * interval '1 minute')`;
  const result = await tx.execute<Row>(
    sql`select ${COLUMNS} from appointments
        where local_date between ${addDays(time.localDate, -1)}::date
                             and ${addDays(time.localDate, 1)}::date
          and status <> 'cancelled'
          and id is distinct from ${except ?? null}::uuid
          and local_date + local_start < ${end}
          and ${start} < local_date + local_start + duration_minutes * interval '1 minute'
        ${ORDER}`,
  );
  return result.rows.map(toAppointment);
}

/**
 * Whether the tenant has this workplace, and whether it is archived. A workplace the tenant does
 * not have is refused as `POST` refuses it.
 */
async function workplaceState(tx: Tx, workplaceId: string): Promise<{ archived: boolean }> {
  const result = await tx.execute<{ archived: boolean }>(
    sql`select archived_at is not null as archived from workplaces where id = ${workplaceId}`,
  );
  const row = result.rows[0];
  if (row === undefined) {
    throw new ProblemException(400, 'validation_error', 'Request validation failed', [
      { path: 'workplaceId', code: 'not_found' },
    ]);
  }
  return row;
}

function archived(): ProblemException {
  return new ProblemException(409, 'workplace_archived', 'Workplace is archived');
}

export interface BookingResult {
  /** `true` when the submission was already stored: the answer is that appointment, unchanged. */
  repeated: boolean;
  appointment: Appointment;
}

@Injectable()
export class AppointmentService {
  constructor(
    private readonly tenantDb: TenantDb,
    private readonly logger: PinoLogger,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly metrics: AppointmentMetrics,
  ) {
    this.logger.setContext(AppointmentService.name);
  }

  /**
   * The tenant's appointments dated `from` to `to`, both included; RLS limits it to the tenant.
   * Cancelled ones are left out, unless they are the ones asked for.
   */
  list(tenantId: string, from: string, to: string, status?: 'cancelled'): Promise<Appointment[]> {
    return this.tenantDb.withTenant(tenantId, async (tx) => {
      const which = status === 'cancelled' ? sql`status = 'cancelled'` : sql`status <> 'cancelled'`;
      const result = await tx.execute<Row>(
        sql`select ${COLUMNS} from appointments
            where local_date between ${from}::date and ${to}::date and ${which} ${ORDER}`,
      );
      return result.rows.map(toAppointment);
    });
  }

  /**
   * Books one appointment. In order: a stored submission answers with what is stored (door 2);
   * a workplace the tenant does not have is refused, and so is an archived one; an overlap not
   * yet confirmed answers `409 overlap` and writes nothing (door 3); else the row is inserted.
   * A new booking, once committed, is counted by its `origin`, which is never stored.
   */
  async book(tenantId: string, booking: NewAppointment): Promise<BookingResult> {
    const result = await this.insert(tenantId, booking);
    if (!result.repeated) {
      this.metrics.booked(booking.origin);
    }
    return result;
  }

  private async insert(tenantId: string, booking: NewAppointment): Promise<BookingResult> {
    try {
      return await this.tenantDb.withTenant(tenantId, async (tx) => {
        // A resend waits for the first send and finds it, and of two bookings at the same time
        // the second sees the first.
        await lockTenant(tx);

        const stored = await bySubmission(tx, booking.submissionId);
        if (stored !== undefined) {
          return { repeated: true, appointment: stored };
        }

        if ((await workplaceState(tx, booking.workplaceId)).archived) {
          throw archived();
        }

        if (!booking.overlapConfirmed) {
          const found = await collisions(tx, booking);
          if (found.length > 0) {
            throw new OverlapException(found);
          }
        }

        const id = uuidv7();
        await tx.execute(
          sql`insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
                patient_phone, local_date, local_start, duration_minutes)
              values (${id}, app_tenant_id(), ${booking.submissionId}, ${booking.workplaceId},
                ${booking.patientName}, ${booking.patientPhone}, ${booking.localDate}::date,
                ${booking.localStart}::time, ${booking.durationMinutes})`,
        );
        const created = await bySubmission(tx, booking.submissionId);
        if (created === undefined) {
          throw new Error('Inserted appointment not found');
        }
        this.logger.info({ appointmentId: id }, 'appointment.created');
        return { repeated: false, appointment: created };
      });
    } catch (error) {
      // The lock makes this unreachable for one database; the constraint still holds the rule.
      const { code, constraint } = serializeError(error);
      if (code === '23505' && constraint === SUBMISSION_CONSTRAINT) {
        const stored = await this.tenantDb.withTenant(tenantId, (tx) =>
          bySubmission(tx, booking.submissionId),
        );
        if (stored !== undefined) {
          return { repeated: true, appointment: stored };
        }
      }
      throw error;
    }
  }

  /**
   * Moves or corrects a scheduled appointment: every field is replaced, the last save wins. In
   * order: an id the tenant does not have is `404`; a cancelled or missed one is refused; a
   * workplace the tenant does not have is refused, and an archived one unless it is the stored
   * one; an overlap with another appointment not yet confirmed answers `409 overlap`.
   */
  async change(tenantId: string, id: string, change: AppointmentChange): Promise<Appointment> {
    const updated = await this.tenantDb.withTenant(tenantId, async (tx) => {
      await lockTenant(tx);
      const stored = await byId(tx, id);
      if (stored === undefined) {
        throw notFound();
      }
      if (stored.status !== 'scheduled') {
        throw new ProblemException(409, 'not_scheduled', 'Appointment is not scheduled');
      }
      const place = await workplaceState(tx, change.workplaceId);
      if (place.archived && change.workplaceId !== stored.workplaceId) {
        throw archived();
      }
      if (!change.overlapConfirmed) {
        const found = await collisions(tx, change, stored.id);
        if (found.length > 0) {
          throw new OverlapException(found);
        }
      }
      await tx.execute(
        sql`update appointments set
              patient_name = ${change.patientName},
              patient_phone = ${change.patientPhone},
              workplace_id = ${change.workplaceId},
              local_date = ${change.localDate}::date,
              local_start = ${change.localStart}::time,
              duration_minutes = ${change.durationMinutes}
            where id = ${stored.id}`,
      );
      const updated = await byId(tx, stored.id);
      if (updated === undefined) {
        throw new Error('Updated appointment not found');
      }
      const fields = FIELDS.filter((field) => stored[field] !== updated[field]);
      this.logger.info({ appointmentId: stored.id, fields }, 'appointment.changed');
      return updated;
    });
    // Counted once committed, by its `origin`, which is never stored (MC-22).
    this.metrics.changed('edit', change.origin);
    return updated;
  }

  /**
   * Changes an appointment's status (the plan's state diagram): scheduled → cancelled; cancelled
   * → scheduled, warning of an overlap; scheduled → missed once its start has passed in the
   * tenant's zone; missed → scheduled. Between cancelled and missed is refused. The status it
   * already has answers unchanged, so a resent tap is harmless.
   */
  async changeStatus(tenantId: string, id: string, change: StatusChange): Promise<Appointment> {
    const result = await this.tenantDb.withTenant(tenantId, async (tx) => {
      await lockTenant(tx);
      const stored = await byId(tx, id);
      if (stored === undefined) {
        throw notFound();
      }
      const from = stored.status;
      const to = change.status;
      if (from === to) {
        return { appointment: stored, cancelled: false };
      }
      if (from !== 'scheduled' && to !== 'scheduled') {
        throw new ProblemException(409, 'invalid_transition', 'Status change not allowed');
      }
      if (to === 'missed') {
        const past = await tx.execute<{ past: boolean }>(
          sql`select local_date + local_start <= ${tenantNow(this.clock)} as past
              from appointments where id = ${stored.id}`,
        );
        if (past.rows[0]?.past !== true) {
          throw new ProblemException(409, 'not_past', 'Appointment has not started');
        }
      }
      if (from === 'cancelled' && !change.overlapConfirmed) {
        const found = await collisions(tx, stored, stored.id);
        if (found.length > 0) {
          throw new OverlapException(found);
        }
      }
      await tx.execute(sql`update appointments set status = ${to} where id = ${stored.id}`);
      this.logger.info({ appointmentId: stored.id, from, to }, 'appointment.status');
      return { appointment: { ...stored, status: to }, cancelled: to === 'cancelled' };
    });
    // Only a real cancel counts: a resent tap answers the status it already had (MC-22).
    if (result.cancelled) {
      this.metrics.changed('cancel', change.origin);
    }
    return result.appointment;
  }
}
