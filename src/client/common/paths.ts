import type { Appointment } from '../../shared/appointment.js';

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
