import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PinoLogger } from 'nestjs-pino';
import { v7 as uuidv7 } from 'uuid';
import type { Appointment, NewAppointment } from '../../../shared/appointment.js';
import { addDays } from '../../../shared/local-date.js';
import { serializeError } from '../../common/errors.js';
import { ProblemException } from '../../common/problem.exception.js';
import type { Tx } from '../../db/drizzle.js';
import { TenantDb } from '../../db/tenant-db.js';
import { OverlapException } from './overlap.exception.js';

/** One submission, one appointment (door 2, D6). */
const SUBMISSION_CONSTRAINT = 'appointments_tenant_submission';

/** The columns an appointment answers with: the date as `YYYY-MM-DD`, the start as `HH:MM`. */
const COLUMNS = sql`id, workplace_id, patient_name, patient_phone,
  to_char(local_date, 'YYYY-MM-DD') as local_date,
  to_char(local_start, 'HH24:MI') as local_start,
  duration_minutes`;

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
};

function toAppointment(row: Row): Appointment {
  return {
    id: row.id,
    workplaceId: row.workplace_id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    localDate: row.local_date,
    localStart: row.local_start,
    durationMinutes: row.duration_minutes,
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
 * Appointments of the tenant whose time intersects the new one, at any workplace (D7). Times are
 * the local date plus the clock time; the day before is read too, so one running past midnight
 * counts. Touching ends do not intersect.
 */
async function collisions(tx: Tx, booking: NewAppointment): Promise<Appointment[]> {
  const start = sql`(${booking.localDate}::date + ${booking.localStart}::time)`;
  const end = sql`(${start} + ${booking.durationMinutes} * interval '1 minute')`;
  const result = await tx.execute<Row>(
    sql`select ${COLUMNS} from appointments
        where local_date between ${addDays(booking.localDate, -1)}::date
                             and ${addDays(booking.localDate, 1)}::date
          and local_date + local_start < ${end}
          and ${start} < local_date + local_start + duration_minutes * interval '1 minute'
        ${ORDER}`,
  );
  return result.rows.map(toAppointment);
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
  ) {
    this.logger.setContext(AppointmentService.name);
  }

  /** The tenant's appointments dated `from` to `to`, both included; RLS limits it to the tenant. */
  list(tenantId: string, from: string, to: string): Promise<Appointment[]> {
    return this.tenantDb.withTenant(tenantId, async (tx) => {
      const result = await tx.execute<Row>(
        sql`select ${COLUMNS} from appointments
            where local_date between ${from}::date and ${to}::date ${ORDER}`,
      );
      return result.rows.map(toAppointment);
    });
  }

  /**
   * Books one appointment. In order: a stored submission answers with what is stored (door 2);
   * a workplace the tenant does not have is refused; an overlap not yet confirmed answers
   * `409 overlap` and writes nothing (door 3); else the row is inserted.
   */
  async book(tenantId: string, booking: NewAppointment): Promise<BookingResult> {
    try {
      return await this.tenantDb.withTenant(tenantId, async (tx) => {
        // Bookings of one tenant take turns: a resend waits for the first send and finds it, and
        // of two bookings at the same time the second sees the first. `no key update` conflicts
        // with itself but not with inserts that reference the tenant, such as a sign-in's session.
        await tx.execute(sql`select 1 from tenants where id = app_tenant_id() for no key update`);

        const stored = await bySubmission(tx, booking.submissionId);
        if (stored !== undefined) {
          return { repeated: true, appointment: stored };
        }

        const workplace = await tx.execute(
          sql`select 1 from workplaces where id = ${booking.workplaceId}`,
        );
        if (workplace.rows.length === 0) {
          throw new ProblemException(400, 'validation_error', 'Request validation failed', [
            { path: 'workplaceId', code: 'not_found' },
          ]);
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
}
