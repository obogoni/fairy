import {
  type Appointment,
  appointmentResponseSchema,
  type ChangeAppointmentRequest,
  type CreateAppointmentRequest,
} from '../../../shared/appointment.js';
import { call, SAVE_TIMEOUT_MS } from '../../common/api.js';
import {
  changeAppointment,
  type ChangeOutcome,
  type Failure,
  outcomeOf,
} from '../../common/appointments.js';

/** What a save led to. Only `created` and `repeated` mean the appointment is stored. */
export type SaveOutcome =
  | { kind: 'created'; appointment: Appointment }
  | { kind: 'repeated'; appointment: Appointment }
  | Failure;

/**
 * Sends one booking. A save with no answer in 15 s, a failed connection or a 5xx is
 * `not-confirmed`: it may have landed, and a resend with the same submission id is safe (D6).
 * It does not go through the query cache, so a 401 shows "Sua sessão terminou" over the form
 * instead of the global sign-out.
 */
export async function saveBooking(body: CreateAppointmentRequest): Promise<SaveOutcome> {
  try {
    const response = await call('/appointments', 'POST', body, SAVE_TIMEOUT_MS);
    const { appointment } = appointmentResponseSchema.parse(await response.json());
    return { kind: response.status === 200 ? 'repeated' : 'created', appointment };
  } catch (error) {
    return outcomeOf(error);
  }
}

/** Moves or corrects an appointment: every field, the last save wins. */
export function saveChange(id: string, body: ChangeAppointmentRequest): Promise<ChangeOutcome> {
  return changeAppointment(id, body);
}
