import type { QueryClient, QueryKey } from '@tanstack/react-query';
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

/** The agenda's read of the appointments that are not cancelled, from `from` to `to`. */
export function rangeKey(from: string, to: string) {
  return [...APPOINTMENTS_KEY, 'range', from, to] as const;
}

/** Cancelados' read of one day's cancelled appointments. */
export function cancelledKey(day: string) {
  return [...APPOINTMENTS_KEY, 'cancelled', day] as const;
}

/** Which appointments a key built above reads; `undefined` for any other key. */
function listOf(key: QueryKey): { cancelled: boolean; from: string; to: string } | undefined {
  const [, kind, first, second] = key;
  if (kind === 'range' && typeof first === 'string' && typeof second === 'string') {
    return { cancelled: false, from: first, to: second };
  }
  if (kind === 'cancelled' && typeof first === 'string') {
    return { cancelled: true, from: first, to: first };
  }
  return undefined;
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
      const problem = overlapProblemSchema.safeParse(error.problem);
      return { kind: 'overlap', collisions: problem.data?.collisions ?? [] };
    }
    return error.status >= 500 ? { kind: 'not-confirmed' } : { kind: 'refused' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * What a change led to. Only `saved` means it is stored. No answer in 15 s, a failed connection or
 * a 5xx is `not-confirmed`: the change is resent as it is, which is safe because a change replaces
 * every field and a status already set answers unchanged. Any other 4xx but `409 overlap` and `401`
 * is `refused`: the appointment or its place changed elsewhere, so the same change would be refused
 * again (`409 not_scheduled`, `409 workplace_archived`, `409 invalid_transition`, `404`).
 */
export type ChangeOutcome =
  | { kind: 'saved'; appointment: Appointment }
  | { kind: 'overlap'; collisions: Appointment[] }
  | { kind: 'signed-out' }
  | { kind: 'refused' }
  | { kind: 'not-confirmed' };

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
    const read = listOf(key);
    if (list === undefined || read === undefined) {
      continue;
    }
    const belongs =
      (appointment.status === 'cancelled') === read.cancelled &&
      read.from <= appointment.localDate &&
      appointment.localDate <= read.to;
    const others = list.filter((item) => item.id !== appointment.id);
    queryClient.setQueryData<Appointment[]>(
      key,
      belongs ? [...others, appointment].sort(byStart) : others,
    );
  }
  void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
}
