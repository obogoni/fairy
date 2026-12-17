import type { Appointment } from '../../shared/appointment.js';
import { parseDay } from '../../shared/local-date.js';

/** Where the agenda shows `day`: Hoje for today, the week of that date otherwise. */
export function agendaPath(day: string, today: string): string {
  return day === today ? '/' : `/semana?de=${day}`;
}

/** The appointment screen's address: an id and a date, no patient data (D4). */
export function appointmentPath(appointment: Pick<Appointment, 'id' | 'localDate'>): string {
  return `/consulta/${appointment.id}?dia=${appointment.localDate}`;
}

/** The edit form's address. */
export function editPath(appointment: Pick<Appointment, 'id' | 'localDate'>): string {
  return `/consulta/${appointment.id}/editar?dia=${appointment.localDate}`;
}

/** Where the booking form was opened from, when that is a path of this app; else the start page. */
export function originOf(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.startsWith('/agendar')
    ? from
    : '/';
}

/**
 * The day the booking form was asked to start on, when its opener names one: a free day opened
 * from the month (Q1). Else undefined, and the form starts on today.
 */
export function bookingDayOf(state: unknown): string | undefined {
  const day = (state as { day?: unknown } | null)?.day;
  return typeof day === 'string' ? parseDay(day) : undefined;
}
