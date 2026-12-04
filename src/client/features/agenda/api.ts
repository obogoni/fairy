import { type Appointment, appointmentsResponseSchema } from '../../../shared/appointment.js';
import { read } from '../../common/api.js';

/**
 * Every appointment dated `from` to `to`, both included, in date and start order: the scheduled
 * and missed ones, or only the cancelled ones.
 */
export async function readAppointments(
  from: string,
  to: string,
  status?: 'cancelled',
): Promise<Appointment[]> {
  const query = new URLSearchParams(status === undefined ? { from, to } : { from, to, status });
  return appointmentsResponseSchema.parse(await read(`/appointments?${query}`)).appointments;
}
