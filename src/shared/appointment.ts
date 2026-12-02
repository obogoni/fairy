import { z } from 'zod';
import { daysBetween, parseDay } from './local-date.js';
import { problemSchema } from './problem.js';
import { normaliseTypedName } from './text.js';

/** The longest patient name, after normalising. */
export const PATIENT_NAME_MAX = 80;

/** The lengths the booking form offers, in minutes (capture 09). */
export const bookingDurations = [30, 45, 60, 90, 120] as const;

/** The longest range `GET /appointments` reads, in days, both ends included. */
export const APPOINTMENTS_RANGE_MAX_DAYS = 42;

/**
 * A Brazilian phone as stored: area code plus number, 10 or 11 digits, after removing spaces,
 * dashes, dots and parentheses (AD-011). `null` for an empty phone; `undefined` when it is not
 * one, which the schema refuses.
 */
export function normalisePhone(value: string): string | null | undefined {
  const digits = value.replace(/[\s\-.()]/g, '');
  if (digits === '') {
    return null;
  }
  return /^[1-9]{2}\d{8,9}$/.test(digits) ? digits : undefined;
}

const daySchema = z.string().refine((value) => parseDay(value) !== undefined, {
  error: 'Not a calendar date',
});

const startSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const phoneSchema = z
  .string()
  .nullish()
  .transform((value, context) => {
    const phone = normalisePhone(value ?? '');
    if (phone === undefined) {
      context.addIssue({ code: 'custom', message: 'Not a Brazilian phone with area code' });
      return z.NEVER;
    }
    return phone;
  });

/** `POST /appointments`. */
export const createAppointmentRequestSchema = z.strictObject({
  submissionId: z.uuid(),
  patientName: z
    .string()
    .transform(normaliseTypedName)
    .pipe(z.string().min(1).max(PATIENT_NAME_MAX)),
  patientPhone: phoneSchema,
  workplaceId: z.uuid(),
  localDate: daySchema,
  localStart: startSchema,
  durationMinutes: z.union(bookingDurations.map((value) => z.literal(value))),
  overlapConfirmed: z.boolean(),
});

export type CreateAppointmentRequest = z.input<typeof createAppointmentRequestSchema>;
export type NewAppointment = z.output<typeof createAppointmentRequestSchema>;

/** An appointment: the agreed local date and clock time, its length and place (D5). */
export const appointmentSchema = z.object({
  id: z.uuid(),
  workplaceId: z.uuid(),
  patientName: z.string(),
  patientPhone: z.string().nullable(),
  localDate: z.string(),
  localStart: z.string(),
  durationMinutes: z.number().int(),
});

export type Appointment = z.infer<typeof appointmentSchema>;

/** `409 overlap`: nothing was saved; `collisions` are the appointments it intersects, in order. */
export const overlapProblemSchema = problemSchema.extend({
  type: z.literal('overlap'),
  collisions: z.array(appointmentSchema),
});

export type OverlapProblem = z.infer<typeof overlapProblemSchema>;

/** `201` for a new booking, `200` for a repeated submission. */
export const appointmentResponseSchema = z.object({ appointment: appointmentSchema });

/** `GET /appointments?from&to`: both ends included, at most 42 days. */
export const appointmentsQuerySchema = z
  .strictObject({ from: daySchema, to: daySchema })
  .refine((query) => daysBetween(query.from, query.to) >= 0, {
    error: '`to` is before `from`',
    path: ['to'],
  })
  .refine((query) => daysBetween(query.from, query.to) < APPOINTMENTS_RANGE_MAX_DAYS, {
    error: 'Range over 42 days',
    path: ['to'],
  });

export type AppointmentsQuery = z.infer<typeof appointmentsQuerySchema>;

export const appointmentsResponseSchema = z.object({ appointments: z.array(appointmentSchema) });

export type AppointmentsResponse = z.infer<typeof appointmentsResponseSchema>;
