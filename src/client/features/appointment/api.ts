import {
  type Appointment,
  appointmentResponseSchema,
  appointmentsResponseSchema,
  type CreateAppointmentRequest,
} from '../../../shared/appointment.js';
import { problemSchema } from '../../../shared/problem.js';
import { ApiError, call } from '../../common/api.js';

export const APPOINTMENTS_KEY = ['appointments'] as const;

/** Every appointment dated `day`, in start order. */
export async function fetchDay(day: string): Promise<Appointment[]> {
  const query = new URLSearchParams({ from: day, to: day });
  return appointmentsResponseSchema.parse(await (await call(`/appointments?${query}`)).json())
    .appointments;
}

/** How long a save may go unanswered before it counts as not confirmed. */
export const SAVE_TIMEOUT_MS = 15_000;

/** What a save led to. Only `created` and `repeated` mean the appointment is stored. */
export type SaveOutcome =
  | { kind: 'created'; appointment: Appointment }
  | { kind: 'repeated'; appointment: Appointment }
  | { kind: 'overlap'; collisions: Appointment[] }
  | { kind: 'signed-out' }
  | { kind: 'refused' }
  | { kind: 'not-confirmed' };

/**
 * Sends one booking. A save with no answer in 15 s, a failed connection or a 5xx is
 * `not-confirmed`: it may have landed, and a resend with the same submission id is safe (D6).
 * It does not go through the query cache, so a 401 shows "Sua sessão terminou" over the form
 * instead of the global sign-out.
 */
export async function saveBooking(body: CreateAppointmentRequest): Promise<SaveOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, SAVE_TIMEOUT_MS);
  try {
    const response = await call('/appointments', 'POST', body, controller.signal);
    const { appointment } = appointmentResponseSchema.parse(await response.json());
    return { kind: response.status === 200 ? 'repeated' : 'created', appointment };
  } catch (error) {
    if (!(error instanceof ApiError)) {
      return { kind: 'not-confirmed' };
    }
    if (error.status === 401) {
      return { kind: 'signed-out' };
    }
    if (error.type === 'overlap') {
      const problem = problemSchema.safeParse(error.problem);
      return { kind: 'overlap', collisions: problem.data?.collisions ?? [] };
    }
    return error.status >= 500 ? { kind: 'not-confirmed' } : { kind: 'refused' };
  } finally {
    clearTimeout(timer);
  }
}
