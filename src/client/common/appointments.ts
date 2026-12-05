import { type QueryClient, type QueryKey, queryOptions } from '@tanstack/react-query';
import {
  type Appointment,
  appointmentResponseSchema,
  appointmentsResponseSchema,
  overlapProblemSchema,
} from '../../shared/appointment.js';
import { ALWAYS_FRESH, ApiError, call, read, SAVE_TIMEOUT_MS } from './api.js';

export const APPOINTMENTS_KEY = ['appointments'] as const;

/** The agenda's read of the appointments that are not cancelled, from `from` to `to`. */
export function rangeKey(from: string, to: string) {
  return [...APPOINTMENTS_KEY, 'range', from, to] as const;
}

/** Cancelados' read of one day's cancelled appointments. */
export function cancelledKey(day: string) {
  return [...APPOINTMENTS_KEY, 'cancelled', day] as const;
}

/**
 * Every appointment dated `from` to `to`, both included, in date and start order: the scheduled
 * and missed ones, or only the cancelled ones.
 */
async function readAppointments(
  from: string,
  to: string,
  status?: 'cancelled',
): Promise<Appointment[]> {
  const query = new URLSearchParams(status === undefined ? { from, to } : { from, to, status });
  return appointmentsResponseSchema.parse(await read(`/appointments?${query}`)).appointments;
}

/** The scheduled and missed appointments from `from` to `to`, always fresh. */
export function appointmentsQuery(from: string, to: string) {
  return queryOptions({
    queryKey: rangeKey(from, to),
    queryFn: () => readAppointments(from, to),
    ...ALWAYS_FRESH,
  });
}

/** One day's cancelled appointments, always fresh. */
export function cancelledQuery(day: string) {
  return queryOptions({
    queryKey: cancelledKey(day),
    queryFn: () => readAppointments(day, day, 'cancelled'),
    ...ALWAYS_FRESH,
  });
}

/** A failed save or change, by what the dentist is told. */
export type Failure =
  | { kind: 'overlap'; collisions: Appointment[] }
  | { kind: 'signed-out' }
  | { kind: 'refused' }
  | { kind: 'not-confirmed' };

/**
 * What a failed save or change led to. No answer in 15 s, a failed connection or a 5xx is
 * `not-confirmed`: it may have landed, and resending it is safe. A `401` is `signed-out`. Any other
 * 4xx but `409 overlap` is `refused`: the appointment or its place changed elsewhere, so the same
 * save would be refused again.
 */
export function outcomeOf(error: unknown): Failure {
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
}

/** What a change led to. Only `saved` means it is stored. */
export type ChangeOutcome = { kind: 'saved'; appointment: Appointment } | Failure;

/**
 * `PATCH /appointments/{id}`: a move or correction (every field, the last save wins) or a status.
 * An unconfirmed change is resent as it is, which is safe because a change replaces every field
 * and a status already set answers unchanged.
 */
export async function changeAppointment(id: string, body: unknown): Promise<ChangeOutcome> {
  try {
    const response = await call(
      `/appointments/${encodeURIComponent(id)}`,
      'PATCH',
      body,
      SAVE_TIMEOUT_MS,
    );
    return { kind: 'saved', ...appointmentResponseSchema.parse(await response.json()) };
  } catch (error) {
    return outcomeOf(error);
  }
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
    const range = listOf(key);
    if (list === undefined || range === undefined) {
      continue;
    }
    const belongs =
      (appointment.status === 'cancelled') === range.cancelled &&
      range.from <= appointment.localDate &&
      appointment.localDate <= range.to;
    const others = list.filter((item) => item.id !== appointment.id);
    queryClient.setQueryData<Appointment[]>(
      key,
      belongs ? [...others, appointment].sort(byStart) : others,
    );
  }
  void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
}
