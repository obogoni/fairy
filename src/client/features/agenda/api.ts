import { type Appointment, appointmentsResponseSchema } from '../../../shared/appointment.js';
import { read } from '../../common/api.js';

/** Every appointment dated `from` to `to`, both included, in date and start order. */
export async function readAppointments(from: string, to: string): Promise<Appointment[]> {
  const query = new URLSearchParams({ from, to });
  return appointmentsResponseSchema.parse(await read(`/appointments?${query}`)).appointments;
}
