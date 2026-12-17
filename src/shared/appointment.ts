import * as z from 'zod/mini';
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

const daySchema = z
  .string()
  .check(z.refine((value) => parseDay(value) !== undefined, { error: 'Not a calendar date' }));

const startSchema = z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/));

const phoneSchema = z.pipe(
  z.nullish(z.string()),
  z.transform((value: string | null | undefined, context) => {
    const phone = normalisePhone(value ?? '');
    if (phone === undefined) {
      context.issues.push({
        code: 'custom',
        message: 'Not a Brazilian phone with area code',
        input: value,
      });
      return z.NEVER;
    }
    return phone;
  }),
);

/** An appointment's fields as the dentist types them, with the rules of the booking form. */
export const fieldsShape = {
  patientName: z.pipe(
    z.pipe(z.string(), z.transform(normaliseTypedName)),
    z.string().check(z.minLength(1), z.maxLength(PATIENT_NAME_MAX)),
  ),
  patientPhone: phoneSchema,
  workplaceId: z.uuid(),
  localDate: daySchema,
  localStart: startSchema,
  durationMinutes: z.union(bookingDurations.map((value) => z.literal(value))),
  overlapConfirmed: z.boolean(),
};

/**
 * Where a booking came from (door 1): absent for the form, else the assistant's proposal and
 * whether any field differs from it. It feeds a counter and is never stored.
 */
export const bookingOriginSchema = z.strictObject({
  kind: z.literal('assistant'),
  edited: z.boolean(),
});

export type BookingOrigin = z.infer<typeof bookingOriginSchema>;

/** `POST /appointments`. */
export const createAppointmentRequestSchema = z.strictObject({
  submissionId: z.uuid(),
  ...fieldsShape,
  origin: z.optional(bookingOriginSchema),
});

export type CreateAppointmentRequest = z.input<typeof createAppointmentRequestSchema>;
export type NewAppointment = z.output<typeof createAppointmentRequestSchema>;

/** Scheduled, cancelled (frees its time) or missed ("Faltou", still occupies it) (door 1). */
export const appointmentStatuses = ['scheduled', 'cancelled', 'missed'] as const;

export type AppointmentStatus = (typeof appointmentStatuses)[number];

/**
 * `PATCH /appointments/{id}` that moves or corrects: every field, replaced as a whole. `origin`
 * says the change came from the assistant's proposal; it feeds a counter and is never stored.
 */
export const changeAppointmentRequestSchema = z.strictObject({
  ...fieldsShape,
  origin: z.optional(bookingOriginSchema),
});

/** `PATCH /appointments/{id}` that changes the status only, with the same `origin`. */
export const changeStatusRequestSchema = z.strictObject({
  status: z.enum(appointmentStatuses),
  overlapConfirmed: z.boolean(),
  origin: z.optional(bookingOriginSchema),
});

/** `PATCH /appointments/{id}`: either every field or a status, never both. */
export const updateAppointmentRequestSchema = z.union([
  changeAppointmentRequestSchema,
  changeStatusRequestSchema,
]);

export type ChangeAppointmentRequest = z.input<typeof changeAppointmentRequestSchema>;
export type AppointmentChange = z.output<typeof changeAppointmentRequestSchema>;
export type StatusChange = z.output<typeof changeStatusRequestSchema>;
export type UpdateAppointment = z.output<typeof updateAppointmentRequestSchema>;

/** An appointment: the agreed local date and clock time, its length and place (D5). */
export const appointmentSchema = z.object({
  id: z.uuid(),
  workplaceId: z.uuid(),
  patientName: z.string(),
  patientPhone: z.nullable(z.string()),
  localDate: z.string(),
  localStart: z.string(),
  durationMinutes: z.int(),
  status: z.enum(appointmentStatuses),
});

export type Appointment = z.infer<typeof appointmentSchema>;

/** `409 overlap`: nothing was saved; `collisions` are the appointments it intersects, in order. */
export const overlapProblemSchema = z.extend(problemSchema, {
  type: z.literal('overlap'),
  collisions: z.array(appointmentSchema),
});

export type OverlapProblem = z.infer<typeof overlapProblemSchema>;

/** `201` for a new booking, `200` for a repeated submission. */
export const appointmentResponseSchema = z.object({ appointment: appointmentSchema });

/**
 * `GET /appointments?from&to[&status=cancelled]`: both ends included, at most 42 days. Without
 * `status` the cancelled ones are left out; with it, only they are read.
 */
export const appointmentsQuerySchema = z
  .strictObject({ from: daySchema, to: daySchema, status: z.optional(z.literal('cancelled')) })
  .check(
    z.refine((query) => daysBetween(query.from, query.to) >= 0, {
      error: '`to` is before `from`',
      path: ['to'],
    }),
    z.refine((query) => daysBetween(query.from, query.to) < APPOINTMENTS_RANGE_MAX_DAYS, {
      error: 'Range over 42 days',
      path: ['to'],
    }),
  );

export type AppointmentsQuery = z.infer<typeof appointmentsQuerySchema>;

export const appointmentsResponseSchema = z.object({ appointments: z.array(appointmentSchema) });

export type AppointmentsResponse = z.infer<typeof appointmentsResponseSchema>;
