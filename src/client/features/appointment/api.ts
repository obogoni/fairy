import type { QueryClient } from '@tanstack/react-query';
import {
  type Appointment,
  appointmentResponseSchema,
  type AppointmentStatus,
  type ChangeAppointmentRequest,
  type CreateAppointmentRequest,
  overlapProblemSchema,
} from '../../../shared/appointment.js';
import { ApiError, call } from '../../common/api.js';

export const APPOINTMENTS_KEY = ['appointments'] as const;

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
      const problem = overlapProblemSchema.safeParse(error.problem);
      return { kind: 'overlap', collisions: problem.data?.collisions ?? [] };
    }
    return error.status >= 500 ? { kind: 'not-confirmed' } : { kind: 'refused' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * What a change led to. Only `saved` means it is stored. Any answer but `200`, `409 overlap` and
 * `401`, and no answer in 15 s, is `failed`: the change is resent as it is, which is safe because
 * a change replaces every field and a status already set answers unchanged.
 */
export type ChangeOutcome =
  | { kind: 'saved'; appointment: Appointment }
  | { kind: 'overlap'; collisions: Appointment[] }
  | { kind: 'signed-out' }
  | { kind: 'failed' };

async function patch(id: string, body: unknown): Promise<ChangeOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, SAVE_TIMEOUT_MS);
  try {
    const response = await call(
      `/appointments/${encodeURIComponent(id)}`,
      'PATCH',
      body,
      controller.signal,
    );
    return { kind: 'saved', ...appointmentResponseSchema.parse(await response.json()) };
  } catch (error) {
    if (!(error instanceof ApiError)) {
      return { kind: 'failed' };
    }
    if (error.status === 401) {
      return { kind: 'signed-out' };
    }
    if (error.type === 'overlap') {
      const problem = overlapProblemSchema.safeParse(error.problem);
      return { kind: 'overlap', collisions: problem.data?.collisions ?? [] };
    }
    return { kind: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

/** Moves or corrects an appointment: every field, the last save wins. */
export function saveChange(id: string, body: ChangeAppointmentRequest): Promise<ChangeOutcome> {
  return patch(id, body);
}

/** Cancels, restores, marks "Faltou" or undoes it. */
export function changeStatus(
  id: string,
  status: AppointmentStatus,
  overlapConfirmed: boolean,
): Promise<ChangeOutcome> {
  return patch(id, { status, overlapConfirmed });
}

function byStart(a: Appointment, b: Appointment): number {
  return `${a.localDate} ${a.localStart}`.localeCompare(`${b.localDate} ${b.localStart}`);
}

/**
 * Puts a changed appointment where the agenda's reads in memory expect it, so no screen shows it
 * as it was while they are read again: out of every list, then back, in start order, into the
 * lists whose days and status it now has. Then every read of appointments is repeated.
 */
export function storeChanged(queryClient: QueryClient, appointment: Appointment): void {
  for (const [key, list] of queryClient.getQueriesData<Appointment[]>({
    queryKey: APPOINTMENTS_KEY,
  })) {
    if (list === undefined) {
      continue;
    }
    // [appointments, from, to] for the agenda's reads; [appointments, 'cancelled', day] for Cancelados.
    const cancelledList = key[1] === 'cancelled';
    const from = String(cancelledList ? key[2] : key[1]);
    const to = String(key[2]);
    const belongs =
      (appointment.status === 'cancelled') === cancelledList &&
      from <= appointment.localDate &&
      appointment.localDate <= to;
    const others = list.filter((item) => item.id !== appointment.id);
    queryClient.setQueryData<Appointment[]>(
      key,
      belongs ? [...others, appointment].sort(byStart) : others,
    );
  }
  void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
}
